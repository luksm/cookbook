import type { Course, Lang } from './units';
import type { RecipeData } from './schema';
import type { PairingInput } from './pairing';

export type RecipeSummary = {
  slug: string;
  title: string;
  description: string;
  lang: Lang;
  course: Course;
  categories: string[];
  cuisine?: string;
  tags: string[];
  totalMinutes: number;
  /** Ingredient item names (lowercase English). */
  items: string[];
  /** Built image URL. */
  image?: string;
  /** Top pairing suggestions (slugs), precomputed at build time. */
  pairings: string[];
};

export function toPairingInput(slug: string, data: RecipeData<unknown>): PairingInput {
  return {
    slug,
    course: data.course,
    cuisine: data.cuisine,
    tags: data.tags,
    main: data.main,
    pairsWith: data.pairsWith,
  };
}

export function toSummary(
  slug: string,
  data: RecipeData<unknown>,
  imageUrl?: string,
  pairings: string[] = [],
): RecipeSummary {
  return {
    slug,
    title: data.title,
    description: data.description,
    lang: data.lang,
    course: data.course,
    categories: data.categories,
    ...(data.cuisine ? { cuisine: data.cuisine } : {}),
    tags: data.tags,
    totalMinutes: data.prepMinutes + data.cookMinutes,
    items: data.ingredients.map((i) => i.item),
    ...(imageUrl ? { image: imageUrl } : {}),
    pairings,
  };
}
