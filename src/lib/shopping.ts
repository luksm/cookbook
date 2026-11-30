import { toMetric } from './convert';
import { DAYS } from './week';
import { MEALS, type WeekDoc } from './plan-types';
import type { Ingredient } from './schema';

export type Aisle = 'produce' | 'dairy' | 'meat-fish' | 'pantry' | 'other';
export const AISLE_ORDER: readonly Aisle[] = ['produce', 'dairy', 'meat-fish', 'pantry', 'other'];

export type ShoppingLine = {
  item: string;
  aisle: Aisle;
  /** Unrounded. Unit '' is a bare count (qty without a unit). */
  amounts: { qty: number; unit: string; approx: boolean }[];
  /** Recipe titles, de-duplicated. */
  recipes: string[];
};

type RecipeInfo = { title: string; ingredients: Ingredient[] };

export function buildShoppingList(
  week: WeekDoc,
  recipes: Map<string, RecipeInfo>,
  aisles: Record<string, Aisle>,
): { lines: ShoppingLine[]; missing: string[] } {
  const byItem = new Map<string, ShoppingLine>();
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

          const m = toMetric(ing);
          let part: { qty: number; unit: string; approx: boolean } | null = null;
          if (m) part = m;
          else if (ing.qty !== undefined && Number.isFinite(ing.qty) && ing.qty > 0) {
            part = { qty: ing.qty, unit: ing.unit ?? '', approx: false };
          }
          if (!part) continue;
          const existing = line.amounts.find((x) => x.unit === part.unit);
          if (existing) {
            existing.qty += part.qty;
            existing.approx ||= part.approx;
          } else line.amounts.push({ ...part });
        }
      }
    }
  }

  const lines = [...byItem.values()].sort(
    (a, b) =>
      AISLE_ORDER.indexOf(a.aisle) - AISLE_ORDER.indexOf(b.aisle) || a.item.localeCompare(b.item),
  );
  return { lines, missing };
}
