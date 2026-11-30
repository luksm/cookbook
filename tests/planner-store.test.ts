import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { addExtra, addItem, removeExtra, removeItem, setDb, toggleChecked, toggleExtra, watchWeek } from '../src/lib/planner-store';
import { emptyWeek, type WeekDoc } from '../src/lib/plan-types';
import { asUser, client, closeClients } from './emulator';

const EMAIL = 'cook@example.com';
const WEEK = '2026-W49';
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-cookbook',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(async () => {
  setDb(undefined);
  await closeClients();
  await env.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  await setDoc(doc(client('owner'), `allowlist/${EMAIL}`), { ok: true });
  setDb(asUser(EMAIL)); // go through the real rules as an allowlisted user
});

/** Resolve with the first snapshot satisfying `pred`. */
function until(pred: (w: WeekDoc) => boolean): Promise<WeekDoc> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timed out waiting for snapshot')), 8000);
    const off = watchWeek(WEEK, (w) => {
      if (pred(w)) {
        clearTimeout(t);
        off();
        resolve(w);
      }
    });
  });
}

describe('planner-store', () => {
  it('missing doc yields an empty week', async () => {
    expect(await until(() => true)).toEqual(emptyWeek());
  });

  it('addItem then removeItem round-trips through watchWeek', async () => {
    await addItem(WEEK, 'tue', 'dinner', { kind: 'recipe', slug: 'dal' });
    await addItem(WEEK, 'tue', 'dinner', { kind: 'text', text: 'leftovers' });
    const added = await until((w) => w.days.tue.dinner.length === 2);
    expect(added.days.tue.dinner).toEqual([
      { kind: 'recipe', slug: 'dal' },
      { kind: 'text', text: 'leftovers' },
    ]);
    expect(added.days.mon.lunch).toEqual([]); // normalised full shape

    await removeItem(WEEK, 'tue', 'dinner', 0);
    const removed = await until((w) => w.days.tue.dinner.length === 1);
    expect(removed.days.tue.dinner).toEqual([{ kind: 'text', text: 'leftovers' }]);
  });

  it('toggles checked keys and manages extras', async () => {
    await toggleChecked(WEEK, 'rice');
    await until((w) => w.shopping.checked.includes('rice'));
    await toggleChecked(WEEK, 'rice');
    await until((w) => w.shopping.checked.length === 0);

    await addExtra(WEEK, 'tea');
    const w = await until((x) => x.shopping.extras.length === 1);
    const id = w.shopping.extras[0].id;
    await toggleExtra(WEEK, id);
    await until((x) => x.shopping.extras[0]?.checked === true);
    await removeExtra(WEEK, id);
    await until((x) => x.shopping.extras.length === 0);
  });
});
