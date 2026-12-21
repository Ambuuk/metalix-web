import { FirebaseError } from 'firebase/app';
import {
  getAdditionalUserInfo,
  getRedirectResult,
  GoogleAuthProvider,
  OAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type Auth,
  type AuthProvider as FirebaseAuthProvider,
  type UserCredential,
} from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../lib/api';
import { getFirebaseAuth } from '../lib/firebase';
import { AuthContext, type AuthContextValue, type AuthProviderId, type AuthState } from './context';
import { authErrorMessage, isCancelled } from './messages';
import { userResponseSchema } from './schemas';

/** Where popups cannot open (blocked, some in-app browsers), sign-in leaves the page and comes back instead. */
const POPUP_UNAVAILABLE = new Set(['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment']);

function makeProvider(id: AuthProviderId): FirebaseAuthProvider {
  if (id === 'google') {
    const google = new GoogleAuthProvider();
    google.setCustomParameters({ prompt: 'select_account' });
    return google;
  }
  const apple = new OAuthProvider('apple.com');
  apple.addScope('email');
  apple.addScope('name');
  return apple;
}

/**
 * Apple shares the user's name only on their very first sign-in, and it never appears in the ID token,
 * so it is picked up here and sent to the backend once.
 */
function nameFromCredential(cred: UserCredential): string | undefined {
  const clean = (s: unknown) => (typeof s === 'string' ? s.trim() : '');
  let name = clean(cred.user.displayName);
  if (!name) {
    const raw = (getAdditionalUserInfo(cred)?.profile as Record<string, unknown> | null | undefined)?.name;
    if (typeof raw === 'string') name = clean(raw);
    else if (raw && typeof raw === 'object') {
      const { firstName, lastName } = raw as Record<string, unknown>;
      name = [clean(firstName), clean(lastName)].filter(Boolean).join(' ');
    }
  }
  return name ? name.slice(0, 100) : undefined;
}

// Once per page load: the result of a redirect sign-in (null when the page was not opened by one).
let redirectResult: Promise<UserCredential | null> | undefined;
const getRedirectOnce = (auth: Auth) => (redirectResult ??= getRedirectResult(auth));

function initialAuth(): { error: string | null; state: AuthState } {
  try {
    getFirebaseAuth();
    return { error: null, state: { status: 'loading', user: null } };
  } catch (err) {
    console.error(err);
    return { error: authErrorMessage(err), state: { status: 'signed-out', user: null } };
  }
}

/**
 * Sign-in for the whole app (steps 1–4 of the auth flow):
 * Firebase signs the user in with Google or Apple, then the backend is told (POST /api/auth/session), which creates
 * or updates their row in D1 and returns it. On later visits Firebase restores the session and the user is loaded
 * with GET /api/auth/me. The app counts as signed in only once the backend has answered.
 */
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(initialAuth);
  const [state, setState] = useState<AuthState>(initial.state);
  const [error, setError] = useState<string | null>(initial.error);
  const [pending, setPending] = useState<AuthProviderId | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** True while signIn() is completing a sign-in itself: the auth listener leaves it alone meanwhile. */
  const completing = useRef(false);
  /** The Firebase uid whose backend user is in `state`, so it is not loaded twice. */
  const syncedUid = useRef<string | null>(null);

  const finishSignIn = useCallback(async (cred: UserCredential) => {
    const displayName = nameFromCredential(cred);
    try {
      const { user } = await api('/api/auth/session', {
        method: 'POST',
        body: displayName ? { displayName } : {},
        schema: userResponseSchema,
      });
      syncedUid.current = cred.user.uid;
      setState({ status: 'signed-in', user });
      setError(null);
    } catch (err) {
      // Never stay signed in to Firebase without a matching user in our database.
      syncedUid.current = null;
      await firebaseSignOut(getFirebaseAuth()).catch(() => {});
      setState({ status: 'signed-out', user: null });
      throw err;
    }
  }, []);

  useEffect(() => {
    if (initial.error) return;
    const auth = getFirebaseAuth();
    let cancelled = false;
    let generation = 0;

    const redirectDone = getRedirectOnce(auth).then(
      async (cred) => {
        if (!cred || cancelled || syncedUid.current === cred.user.uid) return;
        completing.current = true;
        try {
          await finishSignIn(cred);
        } catch (err) {
          if (!cancelled) setError(authErrorMessage(err));
        } finally {
          completing.current = false;
        }
      },
      (err: unknown) => {
        if (!cancelled && !isCancelled(err)) setError(authErrorMessage(err));
      },
    );

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      const gen = ++generation;
      const stale = () => cancelled || gen !== generation;

      void redirectDone.then(async () => {
        if (stale() || completing.current) return;
        if (!firebaseUser) {
          syncedUid.current = null;
          setState({ status: 'signed-out', user: null });
          return;
        }
        if (syncedUid.current === firebaseUser.uid) return;

        setState({ status: 'loading', user: null });
        try {
          const { user } = await api('/api/auth/me', { schema: userResponseSchema });
          if (stale()) return;
          syncedUid.current = firebaseUser.uid;
          setState({ status: 'signed-in', user });
        } catch (err) {
          if (stale()) return;
          setError(authErrorMessage(err));
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            // The backend refused this account (disabled, or the token is no good): end the Firebase session.
            // The listener runs again with no user and shows the signed-out state.
            await firebaseSignOut(auth).catch(() => {});
          } else {
            setState({ status: 'error', user: null });
          }
        }
      });
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [initial.error, finishSignIn, attempt]);

  const signIn = useCallback(
    async (id: AuthProviderId) => {
      let auth: Auth;
      try {
        auth = getFirebaseAuth();
      } catch (err) {
        setError(authErrorMessage(err));
        return;
      }
      setError(null);
      setPending(id);
      completing.current = true;
      try {
        await finishSignIn(await signInWithPopup(auth, makeProvider(id)));
      } catch (popupErr) {
        let err = popupErr;
        if (popupErr instanceof FirebaseError && POPUP_UNAVAILABLE.has(popupErr.code)) {
          try {
            await signInWithRedirect(auth, makeProvider(id)); // leaves the page; finished on return
            return;
          } catch (redirectErr) {
            err = redirectErr;
          }
        }
        if (!isCancelled(err)) setError(authErrorMessage(err));
      } finally {
        completing.current = false;
        setPending(null);
      }
    },
    [finishSignIn],
  );

  const signOut = useCallback(async () => {
    setError(null);
    try {
      await firebaseSignOut(getFirebaseAuth());
    } catch (err) {
      setError(authErrorMessage(err));
    }
  }, []);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, error, pending, signIn, signOut, retry, clearError }),
    [state, error, pending, signIn, signOut, retry, clearError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
