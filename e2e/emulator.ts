// Node-side helpers for the planner e2e: talk to the Auth and Firestore
// emulators over REST with the emulator's "owner" token (bypasses rules).
import type { Page } from '@playwright/test';

const PROJECT = 'demo-cookbook';
const AUTH = 'http://127.0.0.1:9099';
const FS = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
export const PASSWORD = 'not-a-secret-123';

async function ok(r: Response): Promise<Response> {
  if (!r.ok) throw new Error(`${r.status} ${r.url}: ${await r.text()}`);
  return r;
}

/** A unique example.com address per test. */
export const uniqueEmail = (tag: string): string =>
  `${tag}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@example.com`;

/** Create an email/password user in the Auth emulator, verified by default. */
export async function createUser(email: string, verified = true): Promise<void> {
  const r = await ok(
    await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
    }),
  );
  const { localId } = (await r.json()) as { localId: string };
  if (verified) {
    await ok(
      await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, {
        method: 'POST',
        headers: OWNER,
        body: JSON.stringify({ localId, emailVerified: true }),
      }),
    );
  }
}

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

function enc(v: Json): unknown {
  if (v === null) return { nullValue: null };
  if (Array.isArray(v)) return { arrayValue: v.length ? { values: v.map(enc) } : {} };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
}

function dec(v: Record<string, unknown>): Json {
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return v.booleanValue as boolean;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue as number;
  if ('stringValue' in v) return v.stringValue as string;
  if ('arrayValue' in v) {
    const a = v.arrayValue as { values?: Record<string, unknown>[] };
    return (a.values ?? []).map(dec);
  }
  const m = (v.mapValue as { fields?: Record<string, Record<string, unknown>> }).fields ?? {};
  return Object.fromEntries(Object.entries(m).map(([k, x]) => [k, dec(x)]));
}

const docUrl = (path: string) => `${FS}/${path.split('/').map(encodeURIComponent).join('/')}`;

export async function setDocument(path: string, data: { [k: string]: Json }): Promise<void> {
  const fields = (enc(data) as { mapValue: { fields: unknown } }).mapValue.fields;
  await ok(await fetch(docUrl(path), { method: 'PATCH', headers: OWNER, body: JSON.stringify({ fields }) }));
}

export async function getDocument(path: string): Promise<Json | undefined> {
  const r = await fetch(docUrl(path), { headers: OWNER });
  if (r.status === 404) return undefined;
  await ok(r);
  const { fields } = (await r.json()) as { fields?: Record<string, unknown> };
  return dec({ mapValue: { fields: fields ?? {} } });
}

export async function deleteDocument(path: string): Promise<void> {
  const r = await fetch(docUrl(path), { method: 'DELETE', headers: OWNER });
  if (r.status !== 404) await ok(r);
}

export const allow = (email: string) => setDocument(`allowlist/${email}`, { ok: true });
export const weekPath = (id: string) => `households/home/weeks/${id}`;

/** Sign in through the Auth emulator via the test hook present only in emulator builds. */
export async function signIn(page: Page, email: string): Promise<void> {
  await page.waitForFunction(() => typeof (window as { __cookbookTestSignIn?: unknown }).__cookbookTestSignIn === 'function');
  await page.evaluate(
    ([e, p]) => (window as unknown as { __cookbookTestSignIn: (e: string, p: string) => Promise<void> }).__cookbookTestSignIn(e, p),
    [email, PASSWORD] as const,
  );
}
