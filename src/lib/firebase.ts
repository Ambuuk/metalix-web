import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import { z } from 'zod';

const configSchema = z.object({
  VITE_FIREBASE_API_KEY: z.string().min(1),
  VITE_FIREBASE_AUTH_DOMAIN: z.string().min(1),
  VITE_FIREBASE_PROJECT_ID: z.string().min(1),
  VITE_FIREBASE_APP_ID: z.string().min(1),
});

export class AuthConfigError extends Error {
  constructor(missing: string[]) {
    super(`Firebase is not configured. Set ${missing.join(', ')} in .env.local (see .env.example).`);
    this.name = 'AuthConfigError';
  }
}

let auth: Auth | undefined;

/**
 * The app's single Firebase Auth instance, created on first use so that a missing config only breaks sign-in,
 * not the whole shop. Throws AuthConfigError when the VITE_FIREBASE_* variables are missing.
 */
export function getFirebaseAuth(): Auth {
  if (auth) return auth;

  const parsed = configSchema.safeParse(import.meta.env);
  if (!parsed.success) throw new AuthConfigError(parsed.error.issues.map((i) => String(i.path[0])));
  const env = parsed.data;

  const app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  });
  // initializeAuth (not getAuth) so only what we use is bundled: IndexedDB persistence with a localStorage
  // fallback, and the popup/redirect resolver for Google and Apple.
  auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  auth.languageCode = 'mn';
  return auth;
}
