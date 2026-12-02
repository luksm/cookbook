import { doc, onSnapshot, runTransaction, type Firestore, type FirestoreError, type Unsubscribe } from 'firebase/firestore';
import { db as defaultDb } from './firebase';
import { emptyWeek, type Meal, type PlanItem, type WeekDoc } from './plan-types';
import { DAYS, type Day } from './week';

let dbOverride: Firestore | undefined;

/** Test hook: use this Firestore instance instead of the app's. */
export function setDb(d: Firestore | undefined): void {
  dbOverride = d;
}

const weekRef = (id: string) => doc(dbOverride ?? defaultDb(), 'households', 'home', 'weeks', id);

/** Merge a possibly partial/missing stored doc over an empty week. */
export function normalizeWeek(raw: Partial<WeekDoc> | undefined): WeekDoc {
  const w = emptyWeek();
  if (!raw) return w;
  for (const d of DAYS) {
    for (const m of Object.keys(w.days[d]) as Meal[]) {
      const items = raw.days?.[d]?.[m];
      if (Array.isArray(items)) w.days[d][m] = items;
    }
  }
  if (Array.isArray(raw.shopping?.checked)) w.shopping.checked = raw.shopping.checked;
  if (Array.isArray(raw.shopping?.extras)) w.shopping.extras = raw.shopping.extras;
  return w;
}

export function watchWeek(id: string, cb: (w: WeekDoc) => void, onError?: (e: FirestoreError) => void): Unsubscribe {
  return onSnapshot(
    weekRef(id),
    (snap) => cb(normalizeWeek(snap.data() as Partial<WeekDoc> | undefined)),
    (e) => onError?.(e),
  );
}

async function mutate(id: string, fn: (w: WeekDoc) => void): Promise<void> {
  const ref = weekRef(id);
  await runTransaction(dbOverride ?? defaultDb(), async (tx) => {
    const snap = await tx.get(ref);
    const w = normalizeWeek(snap.data() as Partial<WeekDoc> | undefined);
    fn(w);
    tx.set(ref, w);
  });
}

export const addItem = (id: string, day: Day, meal: Meal, item: PlanItem) =>
  mutate(id, (w) => {
    w.days[day][meal].push(item);
  });

const sameItem = (a: PlanItem, b: PlanItem): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Remove the item at `index`. With `expected`, guards against stale indexes:
 * removes at `index` only if it still matches, else the first matching item, else nothing.
 */
export const removeItem = (id: string, day: Day, meal: Meal, index: number, expected?: PlanItem) =>
  mutate(id, (w) => {
    if (!Number.isInteger(index) || index < 0) return;
    const items = w.days[day][meal];
    if (!expected) {
      if (index < items.length) items.splice(index, 1);
      return;
    }
    const at = items[index] && sameItem(items[index], expected) ? index : items.findIndex((i) => sameItem(i, expected));
    if (at >= 0) items.splice(at, 1);
  });

/**
 * Set (not flip) an item's tick, so two people ticking the same item at once
 * both end up with it ticked. Idempotent.
 */
export const setChecked = (id: string, itemKey: string, checked: boolean) =>
  mutate(id, (w) => {
    const has = w.shopping.checked.includes(itemKey);
    if (checked && !has) w.shopping.checked.push(itemKey);
    if (!checked && has) w.shopping.checked = w.shopping.checked.filter((k) => k !== itemKey);
  });

export const addExtra = (id: string, text: string) =>
  mutate(id, (w) => {
    w.shopping.extras.push({ id: crypto.randomUUID(), text, checked: false });
  });

/** Set (not flip) an extra's tick. Idempotent; no-op if the extra is gone. */
export const setExtraChecked = (id: string, extraId: string, checked: boolean) =>
  mutate(id, (w) => {
    const e = w.shopping.extras.find((x) => x.id === extraId);
    if (e) e.checked = checked;
  });

export const removeExtra = (id: string, extraId: string) =>
  mutate(id, (w) => {
    w.shopping.extras = w.shopping.extras.filter((x) => x.id !== extraId);
  });
