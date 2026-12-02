import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';

let n = 0;
const apps: FirebaseApp[] = [];

/**
 * A modular Firestore client against the emulator. `token` becomes the auth
 * token (claims such as email / email_verified); `'owner'` bypasses rules;
 * omit it for an unauthenticated client.
 */
export function client(token?: string | Record<string, unknown>): Firestore {
  const app = initializeApp({ projectId: 'demo-cookbook' }, `t${n++}`);
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080, token ? { mockUserToken: token as never } : {});
  return db;
}

export const asUser = (email: string, verified = true): Firestore =>
  client({ sub: 'uid-' + email, email, email_verified: verified });

export async function closeClients(): Promise<void> {
  await Promise.all(apps.splice(0).map((a) => deleteApp(a)));
}
