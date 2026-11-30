export const UNITS = [
  'g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'oz', 'lb', 'fl-oz',
  'clove', 'whole', 'pinch', 'slice', 'can', 'bunch', 'piece',
] as const;
export type Unit = (typeof UNITS)[number];

export const COURSES = [
  'breakfast', 'starter', 'main', 'side', 'salad', 'soup',
  'dessert', 'baking', 'drink', 'snack', 'sauce',
] as const;
export type Course = (typeof COURSES)[number];

export const LANGS = ['en', 'pt'] as const;
export type Lang = (typeof LANGS)[number];
