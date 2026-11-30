import type { Course } from './units';

export type PairingInput = {
  slug: string;
  course: Course;
  cuisine?: string;
  tags: string[];
  main?: string;
  pairsWith: string[];
};

/** Directional "target>candidate" keys: a candidate of the second course suits a target of the first. */
const COMPLEMENTS = new Set<string>();
const both = (a: Course, b: Course) => {
  COMPLEMENTS.add(`${a}>${b}`);
  COMPLEMENTS.add(`${b}>${a}`);
};
const oneWay = (target: Course, candidate: Course) => COMPLEMENTS.add(`${target}>${candidate}`);

both('main', 'side');
both('main', 'salad');
both('main', 'sauce');
oneWay('main', 'dessert');
oneWay('starter', 'main');
both('soup', 'baking');
both('breakfast', 'drink');
both('dessert', 'drink');

function score(target: PairingInput, c: PairingInput): number {
  let s = 0;
  if (target.pairsWith.includes(c.slug) || c.pairsWith.includes(target.slug)) s += 100;
  if (COMPLEMENTS.has(`${target.course}>${c.course}`)) s += 10;
  if (target.cuisine && target.cuisine === c.cuisine) s += 3;
  s += c.tags.filter((t) => target.tags.includes(t)).length;
  if (target.main && target.main === c.main) s -= 5;
  return s;
}

export function suggestPairings(target: PairingInput, all: PairingInput[], n = 3): string[] {
  return all
    .filter((c) => c.slug !== target.slug)
    .map((c) => ({ slug: c.slug, score: score(target, c) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug))
    .slice(0, n)
    .map((x) => x.slug);
}
