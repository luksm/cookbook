// Usage: printf '%s' "$TITLE" | node scripts/slugify.mjs     (preferred: title on stdin, never in a shell string)
//    or: node scripts/slugify.mjs "<title>"                    (only for trusted, hand-typed titles)
// Runs the real src/lib/slug.ts (Node strips the types), so slugs always match the site.
import { slugify } from '../src/lib/slug.ts';

let title = process.argv.slice(2).join(' ');
if (!title && !process.stdin.isTTY) {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  title = Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '');
}
if (!title) {
  console.error('usage: slugify.mjs  (title on stdin)');
  process.exit(64);
}
console.log(slugify(title));
