import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const defaultRecipesDir = join(repoRoot, 'recipes');

/** Reads every recipes/<slug>/index.md and returns { slug, data }. */
export function readRecipes(dir = defaultRecipesDir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(dir, d.name, 'index.md')))
    .map((d) => ({
      slug: d.name,
      data: matter(readFileSync(join(dir, d.name, 'index.md'), 'utf8')).data,
    }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}
