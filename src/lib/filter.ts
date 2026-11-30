import { COURSES, LANGS, type Course, type Lang } from './units';
import { fold } from './slug';
import type { RecipeSummary } from './summary';

export const MAX_MINUTES = [20, 45, 90] as const;
export type MaxMinutes = (typeof MAX_MINUTES)[number];

export type FilterState = {
  q: string;
  include: string[];
  exclude: string[];
  maxMinutes: MaxMinutes | null;
  courses: Course[];
  categories: string[];
  cuisines: string[];
  langs: Lang[];
};

export const EMPTY_FILTER: FilterState = {
  q: '', include: [], exclude: [], maxMinutes: null,
  courses: [], categories: [], cuisines: [], langs: [],
};

const hasItem = (r: RecipeSummary, term: string) => {
  const t = fold(term.trim());
  return t !== '' && r.items.some((i) => fold(i).includes(t));
};

export function filterRecipes(list: RecipeSummary[], f: FilterState): RecipeSummary[] {
  const q = fold(f.q.trim());
  return list
    .filter((r) => {
      if (q && !fold(`${r.title} ${r.description}`).includes(q)) return false;
      if (!f.include.every((t) => hasItem(r, t))) return false;
      if (f.exclude.some((t) => hasItem(r, t))) return false;
      if (f.maxMinutes !== null && r.totalMinutes > f.maxMinutes) return false;
      if (f.courses.length && !f.courses.includes(r.course)) return false;
      if (f.categories.length && !r.categories.some((c) => f.categories.includes(c))) return false;
      if (f.cuisines.length && !(r.cuisine && f.cuisines.includes(r.cuisine))) return false;
      if (f.langs.length && !f.langs.includes(r.lang)) return false;
      return true;
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

const list = (p: URLSearchParams, key: string): string[] =>
  (p.get(key) ?? '').split(',').map((s) => s.trim()).filter(Boolean);

export function parseFilter(p: URLSearchParams): FilterState {
  const max = Number(p.get('max'));
  return {
    q: p.get('q') ?? '',
    include: list(p, 'in'),
    exclude: list(p, 'out'),
    maxMinutes: (MAX_MINUTES as readonly number[]).includes(max) ? (max as MaxMinutes) : null,
    courses: list(p, 'course').filter((c): c is Course => (COURSES as readonly string[]).includes(c)),
    categories: list(p, 'cat'),
    cuisines: list(p, 'cuisine'),
    langs: list(p, 'lang').filter((l): l is Lang => (LANGS as readonly string[]).includes(l)),
  };
}

export function serializeFilter(f: FilterState): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  const arrays: [string, string[]][] = [
    ['in', f.include], ['out', f.exclude], ['course', f.courses],
    ['cat', f.categories], ['cuisine', f.cuisines], ['lang', f.langs],
  ];
  if (f.maxMinutes !== null) p.set('max', String(f.maxMinutes));
  for (const [k, v] of arrays) if (v.length) p.set(k, v.join(','));
  return p;
}
