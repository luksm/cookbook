import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { asUser as as, client, closeClients } from './emulator';

const EMAIL = 'cook@example.com';
const WEEK = 'households/home/weeks/2026-W49';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-cookbook',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(async () => {
  await closeClients();
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  const admin = client('owner'); // admin token bypasses rules for seeding
  await setDoc(doc(admin, `allowlist/${EMAIL}`), { ok: true });
  await setDoc(doc(admin, WEEK), { shopping: { checked: [], extras: [] } });
});

describe('firestore rules', () => {
  it('denies unauthenticated week read', async () => {
    await assertFails(getDoc(doc(client(), WEEK)));
  });
  it('allows verified allowlisted user to read and write a week', async () => {
    const db = as(EMAIL);
    await assertSucceeds(getDoc(doc(db, WEEK)));
    await assertSucceeds(setDoc(doc(db, WEEK), { shopping: { checked: ['x'], extras: [] } }));
  });
  it('denies verified user missing from the allowlist', async () => {
    const db = as('stranger@example.com');
    await assertFails(getDoc(doc(db, WEEK)));
    await assertFails(setDoc(doc(db, WEEK), { a: 1 }));
  });
  it('denies unverified email even if allowlisted', async () => {
    await assertFails(getDoc(doc(as(EMAIL, false), WEEK)));
  });
  it('denies any client write to allowlist', async () => {
    await assertFails(setDoc(doc(as(EMAIL), `allowlist/${EMAIL}`), { ok: true }));
    await assertFails(setDoc(doc(as('stranger@example.com'), 'allowlist/stranger@example.com'), { ok: true }));
  });
  it('allows reading own allowlist doc, not others', async () => {
    await assertSucceeds(getDoc(doc(as(EMAIL), `allowlist/${EMAIL}`)));
    await assertFails(getDoc(doc(as('stranger@example.com'), `allowlist/${EMAIL}`)));
  });
  it('allows a non-allowlisted user to attempt own allowlist read (missing doc) without error', async () => {
    await assertSucceeds(getDoc(doc(as('stranger@example.com'), 'allowlist/stranger@example.com')));
  });
  it('denies everything else', async () => {
    await assertFails(getDoc(doc(as(EMAIL), 'other/thing')));
    await assertFails(setDoc(doc(as(EMAIL), 'households/other/weeks/x'), { a: 1 }));
  });
});
