import { describe, it, expect } from 'vitest';
import { filterRecipes, parseFilter, serializeFilter, EMPTY_FILTER, type FilterState } from '../src/lib/filter';
import { toSummary, type RecipeSummary } from '../src/lib/summary';
import type { RecipeData } from '../src/lib/schema';

const chicken: RecipeSummary = {
  slug: 'lemon-garlic-roast-chicken', title: 'Lemon Garlic Roast Chicken',
  description: 'Crisp-skinned roast chicken with lemon.', lang: 'en', course: 'main',
  categories: ['dinner'], cuisine: 'american', tags: ['roast'], totalMinutes: 75,
  items: ['chicken', 'garlic', 'flour', 'lemon', 'olive oil'], image: '/_astro/chicken.jpg',
};
const potatoes: RecipeSummary = {
  slug: 'crispy-smashed-potatoes', title: 'Crispy Smashed Potatoes',
  description: 'Boiled then smashed and roasted.', lang: 'en', course: 'side',
  categories: ['dinner'], tags: [], totalMinutes: 40, items: ['potato', 'olive oil', 'salt'],
};
const pao: RecipeSummary = {
  slug: 'pao-de-queijo', title: 'Pão de Queijo',
  description: 'Brazilian cheese bread.', lang: 'pt', course: 'baking',
  categories: ['snack'], cuisine: 'brazilian', tags: ['gluten free'], totalMinutes: 15,
  items: ['tapioca flour', 'cheese', 'milk', 'egg'],
};
const all = [pao, chicken, potatoes];
const f = (p: Partial<FilterState>): FilterState => ({ ...EMPTY_FILTER, ...p });
const slugs = (l: RecipeSummary[]) => l.map((r) => r.slug);

describe('filterRecipes', () => {
  it('empty filter returns all sorted by title', () => {
    expect(slugs(filterRecipes(all, EMPTY_FILTER))).toEqual([
      'crispy-smashed-potatoes', 'lemon-garlic-roast-chicken', 'pao-de-queijo',
    ]);
  });
  it('include requires all', () => {
    expect(slugs(filterRecipes(all, f({ include: ['garlic', 'lemon'] })))).toEqual([chicken.slug]);
  });
  it('exclude drops matches', () => {
    expect(slugs(filterRecipes(all, f({ exclude: ['chicken'] })))).not.toContain(chicken.slug);
  });
  it('maxMinutes excludes longer recipes', () => {
    const r = filterRecipes(all, f({ maxMinutes: 20 }));
    expect(slugs(r)).toEqual([pao.slug]);
  });
  it('ORs within courses', () => {
    expect(slugs(filterRecipes(all, f({ courses: ['main', 'side'] }))).sort())
      .toEqual([chicken.slug, potatoes.slug].sort());
  });
  it('ANDs across groups', () => {
    expect(filterRecipes(all, f({ courses: ['main'], langs: ['pt'] }))).toEqual([]);
  });
  it('q matches accent-folded title', () => {
    expect(slugs(filterRecipes(all, f({ q: 'pao' })))).toEqual([pao.slug]);
    expect(slugs(filterRecipes(all, f({ q: 'PÃO' })))).toEqual([pao.slug]);
  });
  it('q matches description', () => {
    expect(slugs(filterRecipes(all, f({ q: 'cheese bread' })))).toEqual([pao.slug]);
  });
  it('filters categories and cuisines', () => {
    expect(slugs(filterRecipes(all, f({ categories: ['snack'] })))).toEqual([pao.slug]);
    expect(slugs(filterRecipes(all, f({ cuisines: ['american'] })))).toEqual([chicken.slug]);
  });
});

describe('url state', () => {
  const full: FilterState = {
    q: 'roast chicken', include: ['garlic', 'olive oil'], exclude: ['nuts'], maxMinutes: 45,
    courses: ['main', 'side'], categories: ['dinner'], cuisines: ['american'], langs: ['en', 'pt'],
  };
  it('round-trips', () => {
    expect(parseFilter(serializeFilter(full))).toEqual(full);
  });
  it('empty serialises to empty string', () => {
    expect(serializeFilter(EMPTY_FILTER).toString()).toBe('');
  });
  it('parses empty and invalid params to defaults', () => {
    expect(parseFilter(new URLSearchParams(''))).toEqual(EMPTY_FILTER);
    const p = parseFilter(new URLSearchParams('max=7&course=bogus,main&lang=fr'));
    expect(p.maxMinutes).toBeNull();
    expect(p.courses).toEqual(['main']);
    expect(p.langs).toEqual([]);
  });
});

describe('toSummary', () => {
  const data: RecipeData<string> = {
    title: 'X', description: 'd', added: new Date(), lang: 'en', course: 'main',
    categories: [], tags: [], prepMinutes: 15, cookMinutes: 60, pairsWith: [],
    ingredients: [{ item: 'garlic', text: '2 cloves garlic' }],
  };
  it('computes total minutes and items', () => {
    const s = toSummary('x', data, '/img.jpg');
    expect(s).toMatchObject({ slug: 'x', totalMinutes: 75, items: ['garlic'], image: '/img.jpg' });
  });
});
