import { formatMetric, toMetric } from './convert';
import { DAYS } from './week';
import { MEALS, type WeekDoc } from './plan-types';
import type { Ingredient } from './schema';

export type Aisle = 'produce' | 'dairy' | 'meat-fish' | 'pantry' | 'other';
export const AISLE_ORDER: readonly Aisle[] = ['produce', 'dairy', 'meat-fish', 'pantry', 'other'];

export type ShoppingLine = {
  item: string;
  aisle: Aisle;
  /** Unrounded. Unit '' is a count (qty without a unit, or unit `whole`). */
  amounts: { qty: number; unit: string; approx: boolean }[];
  /** Recipe titles, de-duplicated. */
  recipes: string[];
};

type RecipeInfo = { title: string; ingredients: Ingredient[] };
type Amount = ShoppingLine['amounts'][number];

/** A bare count and `whole` are the same thing on a shopping list: both become ''. */
const countUnit = (unit: string | undefined): string => (unit === undefined || unit === 'whole' ? '' : unit);

/**
 * Sum one item's amounts. If every amount uses the same unit, sum in that unit
 * (2 tbsp + 3 tbsp = 5 tbsp). Only when units differ convert to metric where
 * possible ("metric when mixed"), keeping what can't convert side by side.
 */
function sumAmounts(ings: Ingredient[]): Amount[] {
  const units = new Set(ings.map((i) => countUnit(i.unit)));
  const out: Amount[] = [];
  for (const ing of ings) {
    const part: Amount = (units.size > 1 && toMetric(ing)) || { qty: ing.qty!, unit: countUnit(ing.unit), approx: false };
    const existing = out.find((x) => x.unit === part.unit);
    if (existing) {
      existing.qty += part.qty;
      existing.approx ||= part.approx;
    } else out.push({ ...part });
  }
  return out;
}

export function buildShoppingList(
  week: WeekDoc,
  recipes: Map<string, RecipeInfo>,
  aisles: Record<string, Aisle>,
): { lines: ShoppingLine[]; missing: string[] } {
  const byItem = new Map<string, ShoppingLine>();
  /** Ingredients with a usable qty, per item, summed once all recipes are read. */
  const parts = new Map<string, Ingredient[]>();
  const missing: string[] = [];

  for (const day of DAYS) {
    for (const meal of MEALS) {
      for (const entry of week.days?.[day]?.[meal] ?? []) {
        if (!entry || entry.kind !== 'recipe') continue;
        const recipe = recipes.get(entry.slug);
        if (!recipe) {
          if (!missing.includes(entry.slug)) missing.push(entry.slug);
          continue;
        }
        for (const ing of recipe.ingredients) {
          let line = byItem.get(ing.item);
          if (!line) {
            const a = Object.prototype.hasOwnProperty.call(aisles, ing.item) ? aisles[ing.item]! : 'other';
            line = { item: ing.item, aisle: a, amounts: [], recipes: [] };
            byItem.set(ing.item, line);
          }
          if (!line.recipes.includes(recipe.title)) line.recipes.push(recipe.title);
          if (ing.qty !== undefined && Number.isFinite(ing.qty) && ing.qty > 0) {
            let ps = parts.get(ing.item);
            if (!ps) parts.set(ing.item, (ps = []));
            ps.push(ing);
          }
        }
      }
    }
  }

  for (const [item, ps] of parts) byItem.get(item)!.amounts = sumAmounts(ps);

  const lines = [...byItem.values()].sort(
    (a, b) =>
      AISLE_ORDER.indexOf(a.aisle) - AISLE_ORDER.indexOf(b.aisle) || a.item.localeCompare(b.item),
  );
  return { lines, missing };
}

/** "8 clove", "1" (bare count), "250 g", "≈ 63 g", "1.25 kg". */
export function formatAmount(a: Amount): string {
  if (a.unit === 'g' || a.unit === 'ml') {
    if (a.qty >= 1000) {
      const big = Math.round(a.qty / 10) / 100;
      return `${a.approx ? '≈ ' : ''}${big} ${a.unit === 'g' ? 'kg' : 'l'}`;
    }
    return formatMetric({ qty: a.qty, unit: a.unit, approx: a.approx });
  }
  const q = String(Math.round(a.qty * 100) / 100);
  return a.unit ? `${q} ${a.unit}` : q;
}

export const formatAmounts = (amounts: Amount[]): string => amounts.map(formatAmount).join(' + ');
