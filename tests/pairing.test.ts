import { describe, it, expect } from 'vitest';
import { suggestPairings, type PairingInput } from '../src/lib/pairing';

const mk = (o: Partial<PairingInput> & Pick<PairingInput, 'slug' | 'course'>): PairingInput => ({
  tags: [], pairsWith: [], ...o,
});

describe('suggestPairings', () => {
  it('ranks a reverse explicit link first', () => {
    const chicken = mk({ slug: 'chicken', course: 'main' });
    const potatoes = mk({ slug: 'potatoes', course: 'side', pairsWith: ['chicken'] });
    const salad = mk({ slug: 'a-salad', course: 'salad' });
    expect(suggestPairings(chicken, [chicken, salad, potatoes])[0]).toBe('potatoes');
  });

  it('never suggests the recipe itself', () => {
    const a = mk({ slug: 'a', course: 'main', pairsWith: ['a'], tags: ['x'] });
    expect(suggestPairings(a, [a])).toEqual([]);
  });

  it('returns [] for two mains with nothing in common', () => {
    const a = mk({ slug: 'a', course: 'main' });
    const b = mk({ slug: 'b', course: 'main' });
    expect(suggestPairings(a, [a, b])).toEqual([]);
  });

  it('ranks a side sharing main below a side without it', () => {
    const chicken = mk({ slug: 'chicken', course: 'main', main: 'chicken' });
    const s1 = mk({ slug: 'a-side', course: 'side', main: 'chicken' });
    const s2 = mk({ slug: 'z-side', course: 'side' });
    expect(suggestPairings(chicken, [chicken, s1, s2])).toEqual(['z-side', 'a-side']);
  });

  it('limits results to n', () => {
    const m = mk({ slug: 'm', course: 'main' });
    const sides = ['a', 'b', 'c', 'd'].map((s) => mk({ slug: `side-${s}`, course: 'side' }));
    expect(suggestPairings(m, [m, ...sides], 2)).toEqual(['side-a', 'side-b']);
    expect(suggestPairings(m, [m, ...sides])).toHaveLength(3);
  });

  it('applies directional complements one way only', () => {
    const main = mk({ slug: 'm', course: 'main' });
    const dessert = mk({ slug: 'd', course: 'dessert' });
    expect(suggestPairings(main, [main, dessert])).toEqual(['d']);
    expect(suggestPairings(dessert, [main, dessert])).toEqual([]);
  });

  it('adds cuisine and shared tag points and breaks ties by slug', () => {
    const t = mk({ slug: 't', course: 'main', cuisine: 'thai', tags: ['spicy', 'quick'] });
    const b = mk({ slug: 'b', course: 'main', cuisine: 'thai' });
    const a = mk({ slug: 'a', course: 'main', tags: ['spicy'] });
    const c = mk({ slug: 'c', course: 'main', tags: ['spicy'] });
    expect(suggestPairings(t, [t, c, b, a])).toEqual(['b', 'a', 'c']);
  });
});
