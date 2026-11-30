import { getCollection } from 'astro:content';
import { toSummary } from '../lib/summary';

export async function GET() {
  const recipes = await getCollection('recipes');
  const index = recipes.map((r) => toSummary(r.id, r.data, r.data.image?.src));
  return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } });
}
