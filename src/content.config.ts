import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { makeRecipeSchema } from './lib/schema';

const recipes = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './recipes', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) => makeRecipeSchema(image),
});

export const collections = { recipes };
