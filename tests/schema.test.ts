import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { z } from 'astro/zod';
import { makeRecipeSchema } from '../src/lib/schema';

const schema = makeRecipeSchema(() => z.string());

// Copies of the sample recipes, so these tests don't depend on recipes/ (which may be deleted).
const seedSlugs = ['lemon-garlic-roast-chicken', 'crispy-smashed-potatoes', 'pao-de-queijo'];
const seed = (slug: string) =>
  matter(readFileSync(new URL(`./fixtures/sample-recipes/${slug}/index.md`, import.meta.url), 'utf8')).data;

const valid = () => ({
  title: 'Test Recipe',
  description: 'A recipe used only by the tests.',
  added: '2026-11-30',
  lang: 'en',
  course: 'main',
  categories: ['oven'],
  tags: [],
  prepMinutes: 5,
  cookMinutes: 10,
  servings: 2,
  ingredients: [
    { item: 'flour', qty: 1, unit: 'cup', text: '1 cup flour' },
    { item: 'garlic', qty: 2, unit: 'clove', text: '2 cloves garlic' },
  ] as Array<{ item: string; qty?: number; unit?: string; text: string }>,
  pairsWith: [] as string[] | undefined,
});

describe('recipe schema', () => {
  it('accepts all three seed recipes', () => {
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
