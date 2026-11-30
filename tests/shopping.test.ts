import { describe, expect, it } from 'vitest';
import { buildShoppingList, formatAmounts, type Aisle } from '../src/lib/shopping';
import { emptyWeek } from '../src/lib/plan-types';
import type { Ingredient } from '../src/lib/schema';

type R = { title: string; ingredients: Ingredient[] };
const ing = (item: string, qty?: number, unit?: Ingredient['unit']): Ingredient => ({
  item, qty, unit, text: item,
});

const recipes = new Map<string, R>([
  ['chicken', { title: 'Chicken', ingredients: [ing('garlic', 6, 'clove'), ing('salt'), ing('lemon', 1), ing('flour', 250, 'g')] }],
  ['potatoes', { title: 'Potatoes', ingredients: [ing('garlic', 2, 'clove'), ing('salt'), ing('flour', 1, 'cup')] }],
]);
const aisles: Record<string, Aisle> = { garlic: 'produce', lemon: 'produce', salt: 'pantry', flour: 'pantry', butter: 'dairy' };

function week(...slugs: string[]) {
  const w = emptyWeek();
  slugs.forEach((slug, i) => w.days[i % 2 ? 'tue' : 'mon'].dinner.push({ kind: 'recipe', slug }));
  return w;
}
const line = (r: ReturnType<typeof buildShoppingList>, item: string) => r.lines.find((l) => l.item === item)!;

describe('buildShoppingList', () => {
  it('sums same-unit amounts and lists both recipe titles', () => {
    const g = line(buildShoppingList(week('chicken', 'potatoes'), recipes, aisles), 'garlic');
    expect(g.amounts).toEqual([{ qty: 8, unit: 'clove', approx: false }]);
    expect(g.recipes).toEqual(['Chicken', 'Potatoes']);
  });

  it('merges metric amounts and flags approx', () => {
    const f = line(buildShoppingList(week('chicken', 'potatoes'), recipes, aisles), 'flour');
    expect(f.amounts).toEqual([{ qty: 370, unit: 'g', approx: true }]);
  });

  it('gives no-qty items one line with no amounts', () => {
    const r = buildShoppingList(week('chicken', 'potatoes'), recipes, aisles);
    expect(r.lines.filter((l) => l.item === 'salt')).toHaveLength(1);
    expect(line(r, 'salt').amounts).toEqual([]);
  });

  it('keeps unitless counts under unit empty string', () => {
    expect(line(buildShoppingList(week('chicken'), recipes, aisles), 'lemon').amounts).toEqual([
      { qty: 1, unit: '', approx: false },
    ]);
  });

  it('reports missing slugs without throwing', () => {
    const r = buildShoppingList(week('chicken', 'nope'), recipes, aisles);
    expect(r.missing).toEqual(['nope']);
    expect(r.lines.length).toBeGreaterThan(0);
  });

  it('doubles amounts for a recipe planned twice, titles once', () => {
    const g = line(buildShoppingList(week('chicken', 'chicken'), recipes, aisles), 'garlic');
    expect(g.amounts).toEqual([{ qty: 12, unit: 'clove', approx: false }]);
    expect(g.recipes).toEqual(['Chicken']);
  });

  it('ignores text items', () => {
    const w = week('chicken');
    w.days.wed.lunch.push({ kind: 'text', text: 'leftovers' });
    expect(buildShoppingList(w, recipes, aisles)).toEqual(buildShoppingList(week('chicken'), recipes, aisles));
  });

  it('sorts by aisle then item; unknown items go to other', () => {
    const m = new Map(recipes);
    m.set('x', { title: 'X', ingredients: [ing('zucchini', 1, 'whole')] });
    const r = buildShoppingList(week('chicken', 'x'), m, aisles);
    expect(r.lines.map((l) => l.item)).toEqual(['garlic', 'lemon', 'flour', 'salt', 'zucchini']);
    expect(line(r, 'zucchini').aisle).toBe('other');
  });

  it('tolerates partial or malformed week docs', () => {
    const partial = { days: { mon: { dinner: [null, { kind: 'recipe', slug: 'chicken' }] } }, shopping: { checked: [], extras: [] } };
    const r = buildShoppingList(partial as never, recipes, aisles);
    expect(line(r, 'garlic').amounts).toEqual([{ qty: 6, unit: 'clove', approx: false }]);
    expect(() => buildShoppingList({} as never, recipes, aisles)).not.toThrow();
    expect(buildShoppingList({ days: { mon: {} } } as never, recipes, aisles).lines).toEqual([]);
  });

  it('keeps g and cup side by side when no density exists', () => {
    const m = new Map<string, R>([['a', { title: 'A', ingredients: [ing('mystery', 250, 'g'), ing('mystery', 1, 'cup')] }]]);
    expect(line(buildShoppingList(week('a'), m, aisles), 'mystery').amounts).toEqual([
      { qty: 250, unit: 'g', approx: false },
      { qty: 1, unit: 'cup', approx: false },
    ]);
  });

  it('merges a bare count with whole as one count, shown as a bare number', () => {
    const m = new Map<string, R>([
      ['a', { title: 'A', ingredients: [ing('lemon', 1)] }],
      ['b', { title: 'B', ingredients: [ing('lemon', 2, 'whole')] }],
    ]);
    const l = line(buildShoppingList(week('a', 'b'), m, aisles), 'lemon');
    expect(l.amounts).toEqual([{ qty: 3, unit: '', approx: false }]);
    expect(formatAmounts(l.amounts)).toBe('3');
  });

  it('sums in the shared unit when every amount uses it (no metric conversion)', () => {
    const m = new Map<string, R>([
      ['a', { title: 'A', ingredients: [ing('olive oil', 2, 'tbsp')] }],
      ['b', { title: 'B', ingredients: [ing('olive oil', 3, 'tbsp')] }],
      ['c', { title: 'C', ingredients: [ing('flour', 1, 'cup')] }],
      ['d', { title: 'D', ingredients: [ing('flour', 0.5, 'cup')] }],
    ]);
    const r = buildShoppingList(week('a', 'b', 'c', 'd'), m, aisles);
    expect(line(r, 'olive oil').amounts).toEqual([{ qty: 5, unit: 'tbsp', approx: false }]);
    expect(formatAmounts(line(r, 'olive oil').amounts)).toBe('5 tbsp');
    expect(line(r, 'flour').amounts).toEqual([{ qty: 1.5, unit: 'cup', approx: false }]);
  });

  it('converts to metric only when units differ (kg + g)', () => {
    const m = new Map<string, R>([
      ['a', { title: 'A', ingredients: [ing('potato', 1, 'kg'), ing('potato', 500, 'g')] }],
      ['b', { title: 'B', ingredients: [ing('rice', 1, 'kg')] }],
    ]);
    const r = buildShoppingList(week('a', 'b'), m, aisles);
    expect(line(r, 'potato').amounts).toEqual([{ qty: 1500, unit: 'g', approx: false }]);
    expect(line(r, 'rice').amounts).toEqual([{ qty: 1, unit: 'kg', approx: false }]);
  });

  it('lists a repeated missing slug once', () => {
    expect(buildShoppingList(week('nope', 'nope'), recipes, aisles).missing).toEqual(['nope']);
  });
});
