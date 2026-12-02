import { describe, it, expect } from 'vitest';
import { toMetric, formatMetric } from '../src/lib/convert';
import type { Ingredient } from '../src/lib/schema';

const ing = (item: string, qty?: number, unit?: Ingredient['unit']): Ingredient => ({
  item, qty, unit, text: item,
});
const dens = { flour: { gPerCup: 120 }, milk: { liquid: true as const } };

describe('toMetric', () => {
  it('converts dry volume via density, approx', () => {
    const m = toMetric(ing('flour', 0.5, 'cup'))!;
    expect(m.unit).toBe('g');
    expect(m.qty).toBeCloseTo(60, 5);
    expect(m.approx).toBe(true);
  });
  it('formats 1.5 cup flour', () => {
    expect(formatMetric(toMetric(ing('flour', 1.5, 'cup'))!)).toBe('≈ 180 g');
  });
  it('converts weights exactly', () => {
    const m = toMetric(ing('butter', 8, 'oz'))!;
    expect(m.approx).toBe(false);
    expect(formatMetric(m)).toBe('225 g');
    expect(toMetric(ing('beef', 1, 'lb'))!.qty).toBeCloseTo(453.592, 3);
    expect(toMetric(ing('beef', 2, 'kg'))).toEqual({ qty: 2000, unit: 'g', approx: false });
  });
  it('liquids become ml, exact', () => {
    const m = toMetric(ing('milk', 1, 'cup'))!;
    expect(m.unit).toBe('ml');
    expect(m.approx).toBe(false);
    expect(m.qty).toBeCloseTo(236.588, 3);
    expect(formatMetric(m)).toBe('235 ml');
    expect(toMetric(ing('olive oil', 2, 'tbsp'))!.qty).toBeCloseTo(29.5736, 3);
  });
  it('keeps g and ml', () => {
    expect(formatMetric(toMetric(ing('sugar', 250, 'g'))!)).toBe('250 g');
    expect(toMetric(ing('stock', 500, 'ml'))).toEqual({ qty: 500, unit: 'ml', approx: false });
  });
  it('returns null when it cannot convert faithfully', () => {
    expect(toMetric(ing('garlic', 6, 'clove'))).toBeNull();
    expect(toMetric(ing('saffron', 1, 'tsp'))).toBeNull();
    expect(toMetric(ing('salt'))).toBeNull();
    expect(toMetric(ing('flour', 2))).toBeNull();
    expect(toMetric(ing('flour', 0, 'cup'))).toBeNull();
    expect(toMetric(ing('flour', NaN, 'cup'))).toBeNull();
  });
  it('uses injected densities and matches item exactly', () => {
    expect(toMetric(ing('flour', 1, 'cup'), dens)!.qty).toBeCloseTo(120, 5);
    expect(toMetric(ing('sugar', 1, 'cup'), dens)).toBeNull();
    expect(toMetric(ing('toString', 1, 'cup'), dens)).toBeNull();
  });
});

describe('formatMetric', () => {
  it('rounds by magnitude', () => {
    expect(formatMetric({ qty: 4.94, unit: 'g', approx: false })).toBe('4.9 g');
    expect(formatMetric({ qty: 5, unit: 'g', approx: false })).toBe('5 g');
    expect(formatMetric({ qty: 59.6, unit: 'g', approx: true })).toBe('≈ 60 g');
    expect(formatMetric({ qty: 122, unit: 'ml', approx: false })).toBe('120 ml');
  });
});
