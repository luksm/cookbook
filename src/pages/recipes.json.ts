import { getCollection } from 'astro:content';
import { suggestPairings } from '../lib/pairing';
import { toPairingInput, toSummary } from '../lib/summary';

export async function GET() {
  const recipes = await getCollection('recipes');
  const inputs = recipes.map((r) => toPairingInput(r.id, r.data));
  const index = recipes.map((r, i) =>
    toSummary(r.id, r.data, r.data.image?.src, suggestPairings(inputs[i]!, inputs)),
  );
  return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } });
}
