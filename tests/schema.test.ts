import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import matter from 'gray-matter';
import { z } from 'astro/zod';
import { makeRecipeSchema } from '../src/lib/schema';

const schema = makeRecipeSchema(() => z.string());

const seedSlugs = readdirSync('recipes');
const seed = (slug: string) => matter(readFileSync(`recipes/${slug}/index.md`, 'utf8')).data;

const valid = () => structuredClone(seed('lemon-garlic-roast-chicken'));

describe('recipe schema', () => {
  it('accepts all three seed recipes', () => {
    expect(seedSlugs).toHaveLength(3);
    for (const slug of seedSlugs) {
      const r = schema.safeParse(seed(slug));
      expect(r.success, `${slug}: ${JSON.stringify(r.error?.issues)}`).toBe(true);
    }
  });

  it('rejects lang "fr"', () => {
    expect(schema.safeParse({ ...valid(), lang: 'fr' }).success).toBe(false);
  });

  it('rejects unit "cups"', () => {
    const d = valid();
    d.ingredients[0].unit = 'cups';
    expect(schema.safeParse(d).success).toBe(false);
  });

  it('rejects item "Garlic" (uppercase)', () => {
    const d = valid();
    d.ingredients[1].item = 'Garlic';
    expect(schema.safeParse(d).success).toBe(false);
  });

  it('rejects empty ingredients', () => {
    expect(schema.safeParse({ ...valid(), ingredients: [] }).success).toBe(false);
  });

  it('rejects negative cookMinutes', () => {
    expect(schema.safeParse({ ...valid(), cookMinutes: -5 }).success).toBe(false);
  });

  it('defaults pairsWith to []', () => {
    const d = valid();
    delete d.pairsWith;
    const r = schema.parse(d);
    expect(r.pairsWith).toEqual([]);
  });

  it('allows a recipe without an image', () => {
    const r = schema.safeParse(seed('pao-de-queijo'));
    expect(r.success).toBe(true);
    expect(r.data?.image).toBeUndefined();
  });
});
