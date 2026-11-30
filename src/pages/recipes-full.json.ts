import { getCollection } from 'astro:content';

/** Titles and ingredients of every recipe, for the shopping list. */
export async function GET() {
  const recipes = await getCollection('recipes');
  const full = recipes.map((r) => ({ slug: r.id, title: r.data.title, ingredients: r.data.ingredients }));
  return new Response(JSON.stringify(full), { headers: { 'Content-Type': 'application/json' } });
}
