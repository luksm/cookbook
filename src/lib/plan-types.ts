import { DAYS, type Day } from './week';

export type Meal = 'breakfast' | 'lunch' | 'dinner';
export const MEALS: readonly Meal[] = ['breakfast', 'lunch', 'dinner'];

export type PlanItem = { kind: 'recipe'; slug: string } | { kind: 'text'; text: string };

export type WeekDoc = {
  days: Record<Day, Record<Meal, PlanItem[]>>;
  shopping: {
    /** Item keys that are ticked off. */
    checked: string[];
    extras: { id: string; text: string; checked: boolean }[];
  };
};

export function emptyWeek(): WeekDoc {
  const days = {} as WeekDoc['days'];
  for (const d of DAYS) days[d] = { breakfast: [], lunch: [], dinner: [] };
  return { days, shopping: { checked: [], extras: [] } };
}
