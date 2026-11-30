// Usage: node scripts/find-by-source.mjs <url> [recipesDir]
// Prints the slug of an existing recipe with the same source and exits 1; exits 0 if none.
// URLs compare ignoring www., utm_* params, a trailing slash, the fragment and the scheme.
import { readRecipes, defaultRecipesDir } from './lib.mjs';

export function normalize(raw) {
  let u;
  try {
    u = new URL(String(raw).trim());
  } catch {
    return String(raw).trim();
  }
  const keep = [...u.searchParams].filter(([k]) => !k.toLowerCase().startsWith('utm_'));
  keep.sort(([a], [b]) => a.localeCompare(b));
  const qs = new URLSearchParams(keep).toString();
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const path = u.pathname.replace(/\/+$/, '');
  return `${host}${u.port ? ':' + u.port : ''}${path}${qs ? '?' + qs : ''}`;
}

const url = process.argv[2];
if (!url) {
  console.error('usage: find-by-source.mjs <url> [recipesDir]');
  process.exit(64);
}
const target = normalize(url);
const dir = process.argv[3] ?? process.env.RECIPES_DIR ?? defaultRecipesDir;
const hit = readRecipes(dir).find((r) => r.data.source && normalize(r.data.source) === target);
if (hit) {
  console.log(hit.slug);
  process.exit(1);
}
