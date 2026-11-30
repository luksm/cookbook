import type { PlanItem } from './plan-types';
import type { Course } from './units';
import { weekId, weekStart, type Day } from './week';

/** The slice of `recipes.json` the planner needs. */
export type PlannerRecipe = { slug: string; title: string; course: Course; pairings: string[] };

export const DAY_NAMES: Record<Day, string> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday',
  fri: 'Friday', sat: 'Saturday', sun: 'Sunday',
};

/**
 * Pairing suggestions for one meal: the precomputed pairings of each `main`
 * in it, minus recipes already in the meal or no longer in the cookbook.
 */
export function pairingChips(items: PlanItem[], recipes: Map<string, PlannerRecipe>, n = 3): string[] {
  const present = new Set(items.flatMap((i) => (i.kind === 'recipe' ? [i.slug] : [])));
  const out: string[] = [];
  for (const item of items) {
    if (item.kind !== 'recipe') continue;
    const r = recipes.get(item.slug);
    if (r?.course !== 'main') continue;
    for (const p of r.pairings) {
      if (!present.has(p) && !out.includes(p) && recipes.has(p)) out.push(p);
    }
  }
  return out.slice(0, n);
}

/** The `w` URL parameter if it names a real ISO week, else the week of `now`. */
export function parseWeekParam(search: string, now: Date): string {
  const w = new URLSearchParams(search).get('w');
  if (w && /^\d{4}-W\d{2}$/.test(w) && weekId(weekStart(w)) === w) return w;
  return weekId(now);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dm = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;

/** Date of the n-th day (0 = Monday) of a week. */
export function dayDate(id: string, n: number): Date {
  const s = weekStart(id);
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + n);
}

export const shortDate = dm;

/** "30 Nov – 6 Dec 2026", or with both years when the week spans two. */
export function weekLabel(id: string): string {
  const a = dayDate(id, 0);
  const b = dayDate(id, 6);
  return a.getFullYear() === b.getFullYear()
    ? `${dm(a)} – ${dm(b)} ${b.getFullYear()}`
    : `${dm(a)} ${a.getFullYear()} – ${dm(b)} ${b.getFullYear()}`;
}
