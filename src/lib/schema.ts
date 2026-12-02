import type { ImageMetadata } from 'astro';
import { z } from 'astro/zod';
import { COURSES, LANGS, UNITS } from './units';

/** Lowercase English name: letters, digits, spaces and dashes. */
const name = z.string().regex(/^[a-z0-9 -]+$/, 'use lowercase English (a-z, 0-9, space, dash)');
const slug = z.string().regex(/^[a-z0-9-]+$/);

export const ingredientSchema = z.object({
  item: name,
  qty: z.number().positive().optional(),
  unit: z.enum(UNITS).optional(),
  text: z.string().min(1),
});

/**
 * Builds the recipe front-matter schema. `image` is Astro's image() helper in
 * the content collection, or a plain string schema in unit tests.
 */
export function makeRecipeSchema<I extends z.ZodType>(image: () => I) {
  return z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    image: image().optional(),
    source: z.url().optional(),
    added: z.coerce.date(),
    lang: z.enum(LANGS),
    course: z.enum(COURSES),
    categories: z.array(name).default([]),
    cuisine: name.optional(),
    tags: z.array(name).default([]),
    main: name.optional(),
    prepMinutes: z.number().int().min(0),
    cookMinutes: z.number().int().min(0),
    servings: z.number().int().positive().optional(),
    ingredients: z.array(ingredientSchema).min(1),
    pairsWith: z.array(slug).default([]),
  });
}

export type Ingredient = z.infer<typeof ingredientSchema>;
/** Parsed recipe front-matter. `image` is ImageMetadata in the collection, a string in unit tests. */
export type RecipeData<Img = ImageMetadata> = Omit<
  z.infer<ReturnType<typeof makeRecipeSchema<z.ZodString>>>,
  'image'
> & { image?: Img };
