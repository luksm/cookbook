import type { Ingredient } from './schema';
import defaultDensities from '../../data/densities.json';

export type Densities = Record<string, { gPerCup: number } | { liquid: true }>;
export type Metric = { qty: number; unit: 'g' | 'ml'; approx: boolean };

const CUP_ML = 236.588;
const WEIGHT_G: Record<string, number> = { g: 1, kg: 1000, oz: 28.3495, lb: 453.592 };
const VOLUME_ML: Record<string, number> = {
  ml: 1, l: 1000, tsp: 4.92892, tbsp: 14.7868, cup: CUP_ML, 'fl-oz': 29.5735,
};

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** Returns null whenever a faithful conversion is impossible; never guesses. */
export function toMetric(
  ing: Ingredient,
  densities: Densities = defaultDensities as Densities,
): Metric | null {
  const { qty, unit, item } = ing;
  if (qty === undefined || unit === undefined || !Number.isFinite(qty) || qty <= 0) return null;

  if (has(WEIGHT_G, unit)) return { qty: qty * WEIGHT_G[unit]!, unit: 'g', approx: false };

  if (!has(VOLUME_ML, unit)) return null; // count units
  const ml = qty * VOLUME_ML[unit]!;
  if (unit === 'ml') return { qty: ml, unit: 'ml', approx: false };

  const d = has(densities, item) ? densities[item] : undefined;
  if (!d) return null;
  if ('liquid' in d) return { qty: ml, unit: 'ml', approx: false };
  return { qty: d.gPerCup * (ml / CUP_ML), unit: 'g', approx: true };
}

function round(n: number): number {
  if (n < 10) return Math.round(n * 10) / 10;
  if (n < 100) return Math.round(n);
  return Math.round(n / 5) * 5;
}

export function formatMetric(m: Metric): string {
  return `${m.approx ? '≈ ' : ''}${round(m.qty)} ${m.unit}`;
}
