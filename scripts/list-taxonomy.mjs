// Usage: node scripts/list-taxonomy.mjs [recipesDir]
// Prints { courses, categories, cuisines, tags, items, slugs } already used, so the importer reuses names.
import { readRecipes, defaultRecipesDir } from './lib.mjs';

const recipes = readRecipes(process.argv[2] ?? process.env.RECIPES_DIR ?? defaultRecipesDir);
const uniq = (xs) => [...new Set(xs.filter(Boolean))].sort();

console.log(
  JSON.stringify(
    {
      courses: uniq(recipes.map((r) => r.data.course)),
      categories: uniq(recipes.flatMap((r) => r.data.categories ?? [])),
      cuisines: uniq(recipes.map((r) => r.data.cuisine)),
      tags: uniq(recipes.flatMap((r) => r.data.tags ?? [])),
      items: uniq(recipes.flatMap((r) => (r.data.ingredients ?? []).map((i) => i.item))),
      slugs: recipes.map((r) => r.slug),
    },
    null,
    2,
  ),
);
