import { createContext, useContext } from 'react';
import type { PublicUser } from './schemas';

export type AuthProviderId = 'google' | 'apple';

export type AuthState =
  /** Firebase is restoring a saved session, or the backend profile is loading. */
  | { status: 'loading'; user: null }
  | { status: 'signed-out'; user: null }
  | { status: 'signed-in'; user: PublicUser }
  /** Signed in with Firebase, but the backend could not be reached. `retry` tries again. */
  | { status: 'error'; user: null };

export type AuthContextValue = AuthState & {
  /** A user-facing (Mongolian) message for the last failure, or null. */
  error: string | null;
  /** Which sign-in button is in progress. */
  pending: AuthProviderId | null;
  signIn: (provider: AuthProviderId) => Promise<void>;
  signOut: () => Promise<void>;
  retry: () => void;
  clearError: () => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
