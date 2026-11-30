// Usage: node scripts/extract-jsonld.mjs <url|file>
// Prints the first schema.org Recipe object from the page's JSON-LD as JSON. Exits 2 if there is none.
import { readFileSync } from 'node:fs';

const src = process.argv[2];
if (!src) {
  console.error('usage: extract-jsonld.mjs <url|file>');
  process.exit(64);
}

let html;
try {
  if (/^https?:\/\//i.test(src)) {
    const res = await fetch(src, {
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; cookbook-importer)',
        accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    html = await res.text();
  } else {
    html = readFileSync(src, 'utf8');
  }
} catch (e) {
  console.error(`could not read ${src}: ${e.message}`);
  process.exit(1);
}

const isRecipe = (n) => {
  const t = n?.['@type'];
  return Array.isArray(t) ? t.includes('Recipe') : t === 'Recipe';
};

function find(node) {
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = find(n);
      if (hit) return hit;
    }
    return null;
  }
  if (node && typeof node === 'object') {
    if (isRecipe(node)) return node;
    return find(node['@graph']);
  }
  return null;
}

const blocks = [...html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)];
for (const [, body] of blocks) {
  let json;
  try {
    json = JSON.parse(body.trim());
  } catch {
    continue;
  }
  const hit = find(json);
  if (hit) {
    console.log(JSON.stringify(hit, null, 2));
    process.exit(0);
  }
}
console.error('no schema.org Recipe JSON-LD found');
process.exit(2);
