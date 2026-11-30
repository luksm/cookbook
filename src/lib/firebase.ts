import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  connectAuthEmulator,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, type Firestore } from 'firebase/firestore';

const env = import.meta.env;
// Read directly off import.meta.env so it is a build-time constant and
// production bundles drop the emulator wiring.
const useEmulators = import.meta.env.PUBLIC_USE_EMULATORS === 'true';

let app: FirebaseApp | undefined;
let authInst: Auth | undefined;
let dbInst: Firestore | undefined;

/** Lazily initialise the Firebase app, so importing this module never needs env vars. */
export function getApp(): FirebaseApp {
  if (!app) {
    app =
      getApps()[0] ??
      initializeApp({
        apiKey: env.PUBLIC_FIREBASE_API_KEY,
        authDomain: env.PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: env.PUBLIC_FIREBASE_PROJECT_ID,
        appId: env.PUBLIC_FIREBASE_APP_ID,
      });
  }
  return app;
}

export function auth(): Auth {
  if (!authInst) {
    authInst = getAuth(getApp());
    if (useEmulators) connectAuthEmulator(authInst, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
  return authInst;
}

export function db(): Firestore {
  if (!dbInst) {
    dbInst = getFirestore(getApp());
    if (useEmulators) connectFirestoreEmulator(dbInst, '127.0.0.1', 8080);
  }
  return dbInst;
}

const isMobile = (): boolean =>
  typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

/** Google sign-in: popup, falling back to redirect on mobile or when the popup is blocked. */
export async function signIn(): Promise<void> {
  const provider = new GoogleAuthProvider();
  if (isMobile()) {
    await signInWithRedirect(auth(), provider);
    return;
  }
  try {
    await signInWithPopup(auth(), provider);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth(), provider);
    } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
      throw e;
    }
  }
}

export function signOut(): Promise<void> {
  return fbSignOut(auth());
}

// e2e hook, emulator builds only (the condition is a build-time constant, so
// production bundles drop it): sign in as an Auth-emulator email/password user.
if (import.meta.env.PUBLIC_USE_EMULATORS === 'true' && typeof window !== 'undefined') {
  (window as unknown as { __cookbookTestSignIn: (e: string, p: string) => Promise<void> }).__cookbookTestSignIn =
    async (email, password) => {
      await signInWithEmailAndPassword(auth(), email, password);
    };
}

/**
 * Reports the current user and whether they are on the allowlist. Never throws:
 * a denied or missing `allowlist/{email}` read yields `allowed: false`.
 */
export function onUser(cb: (u: User | null, allowed: boolean) => void): () => void {
  let gen = 0;
  return onAuthStateChanged(auth(), async (user) => {
    const mine = ++gen;
    if (!user || !user.email || !user.emailVerified) {
      cb(user, false);
      return;
    }
    let allowed = false;
    try {
      const snap = await getDoc(doc(db(), 'allowlist', user.email));
      allowed = snap.exists();
    } catch {
      allowed = false;
    }
    if (mine === gen) cb(user, allowed); // drop results superseded by a later auth state
  });
}
