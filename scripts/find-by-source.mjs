// Usage: node scripts/find-by-source.mjs '<url>' [recipesDir]
// Exit codes (anything else means the check FAILED, treat as "stop"):
//   0  no existing recipe has this source (no output)
//   1  duplicate: prints the existing slug
//   3  the check itself failed (e.g. a malformed recipe); message on stderr
//  64  bad usage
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
  console.error("usage: find-by-source.mjs '<url>' [recipesDir]");
  process.exit(64);
}

let hit;
try {
  const target = normalize(url);
  const dir = process.argv[3] ?? process.env.RECIPES_DIR ?? defaultRecipesDir;
  hit = readRecipes(dir).find((r) => r.data.source && normalize(r.data.source) === target);
} catch (e) {
  console.error(`find-by-source check failed: ${e.message}`);
  process.exit(3);
}
if (hit) {
  console.log(hit.slug);
  process.exit(1);
}
