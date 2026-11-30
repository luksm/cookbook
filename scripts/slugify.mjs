// Usage: node scripts/slugify.mjs "<title>"
// Runs the real src/lib/slug.ts (Node strips the types), so slugs always match the site.
import { slugify } from '../src/lib/slug.ts';

const title = process.argv.slice(2).join(' ');
if (!title) {
  console.error('usage: slugify.mjs <title>');
  process.exit(64);
}
console.log(slugify(title));
