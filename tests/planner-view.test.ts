import { describe, expect, it } from 'vitest';
import { pairingChips, parseWeekParam, weekLabel, type PlannerRecipe } from '../src/lib/planner-view';
import { formatAmount, formatAmounts } from '../src/lib/shopping';
import { toSummary } from '../src/lib/summary';
import type { RecipeData } from '../src/lib/schema';
import type { PlanItem } from '../src/lib/plan-types';

const r = (slug: string, course: PlannerRecipe['course'], pairings: string[] = []): PlannerRecipe => ({
  slug, title: slug, course, pairings,
});
const recipes = new Map(
  [
    r('chicken', 'main', ['potatoes', 'salad', 'tart', 'bread']),
    r('stew', 'main', ['bread', 'potatoes']),
    r('potatoes', 'side', ['chicken']),
    r('salad', 'salad'),
    r('tart', 'dessert'),
    r('bread', 'baking'),
  ].map((x) => [x.slug, x]),
);
const rec = (slug: string): PlanItem => ({ kind: 'recipe', slug });

describe('pairingChips', () => {
  it('offers up to 3 pairings of a main, skipping ones already in the meal', () => {
    expect(pairingChips([rec('chicken')], recipes)).toEqual(['potatoes', 'salad', 'tart']);
    expect(pairingChips([rec('chicken'), rec('potatoes')], recipes)).toEqual(['salad', 'tart', 'bread']);
  });
  it('only mains produce chips, and chips are de-duplicated across mains', () => {
    expect(pairingChips([rec('potatoes')], recipes)).toEqual([]);
    expect(pairingChips([rec('stew'), rec('chicken')], recipes)).toEqual(['bread', 'potatoes', 'salad']);
  });
  it('ignores free text, missing recipes and pairings that no longer exist', () => {
    const withGone = new Map(recipes);
    withGone.set('chicken', r('chicken', 'main', ['gone', 'salad']));
    expect(pairingChips([{ kind: 'text', text: 'chicken' }, rec('deleted'), rec('chicken')], withGone)).toEqual(['salad']);
  });
});

describe('parseWeekParam', () => {
  const now = new Date(2026, 10, 30);
  it('accepts a valid ISO week', () => {
    expect(parseWeekParam('?w=2026-W53', now)).toBe('2026-W53');
  });
  it('falls back to the current week for missing or impossible weeks', () => {
    expect(parseWeekParam('', now)).toBe('2026-W49');
    expect(parseWeekParam('?w=2027-W53', now)).toBe('2026-W49');
    expect(parseWeekParam('?w=2026-W00', now)).toBe('2026-W49');
    expect(parseWeekParam('?w=nonsense', now)).toBe('2026-W49');
  });
});

describe('weekLabel', () => {
  it('spans Monday to Sunday', () => {
    expect(weekLabel('2026-W49')).toBe('30 Nov – 6 Dec 2026');
    expect(weekLabel('2026-W53')).toBe('28 Dec 2026 – 3 Jan 2027');
  });
});

describe('formatAmount', () => {
  it('formats counts with their unit and bare counts alone', () => {
    expect(formatAmount({ qty: 8, unit: 'clove', approx: false })).toBe('8 clove');
    expect(formatAmount({ qty: 1, unit: '', approx: false })).toBe('1');
    expect(formatAmount({ qty: 1 / 3, unit: 'whole', approx: false })).toBe('0.33 whole');
  });
  it('formats metric amounts, switching to kg / l from 1000', () => {
    expect(formatAmount({ qty: 250, unit: 'g', approx: false })).toBe('250 g');
    expect(formatAmount({ qty: 62.5, unit: 'g', approx: true })).toBe('≈ 63 g');
    expect(formatAmount({ qty: 1000, unit: 'g', approx: false })).toBe('1 kg');
    expect(formatAmount({ qty: 1250, unit: 'ml', approx: true })).toBe('≈ 1.25 l');
  });
  it('joins several amounts with " + "', () => {
    expect(formatAmounts([{ qty: 250, unit: 'g', approx: false }, { qty: 2, unit: 'pinch', approx: false }])).toBe('250 g + 2 pinch');
  });
});

describe('toSummary pairings', () => {
  const data: RecipeData<string> = {
    title: 'X', description: 'd', added: new Date(), lang: 'en', course: 'main',
    categories: [], tags: [], prepMinutes: 1, cookMinutes: 1, pairsWith: [],
    ingredients: [{ item: 'garlic', text: 'garlic' }],
  };
  it('carries precomputed pairings, defaulting to none', () => {
    expect(toSummary('x', data).pairings).toEqual([]);
    expect(toSummary('x', data, undefined, ['y']).pairings).toEqual(['y']);
  });
});
