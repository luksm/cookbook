export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Day = (typeof DAYS)[number];

const pad = (n: number): string => String(n).padStart(2, '0');

/** ISO 8601 week id ('YYYY-Www') for a date, using local time. */
export function weekId(d: Date): string {
  const date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  // Shift to the Thursday of this ISO week; its year is the ISO year.
  const dow = (date.getDay() + 6) % 7; // Mon=0
  date.setDate(date.getDate() - dow + 3);
  const year = date.getFullYear();
  const jan1 = new Date(year, 0, 1);
  const dayOfYear = Math.round((date.getTime() - jan1.getTime()) / 86400000);
  return `${year}-W${pad(Math.floor(dayOfYear / 7) + 1)}`;
}

/** Local Monday 00:00 of the given ISO week id. */
export function weekStart(id: string): Date {
  const m = /^(\d{4})-W(\d{2})$/.exec(id);
  if (!m) throw new Error(`Invalid week id: ${id}`);
  const year = Number(m[1]);
  const week = Number(m[2]);
  // Jan 4 is always in ISO week 1; step back to its Monday.
  const jan4Dow = (new Date(year, 0, 4).getDay() + 6) % 7; // Mon=0
  return new Date(year, 0, 4 - jan4Dow + (week - 1) * 7);
}

export function shiftWeek(id: string, delta: number): string {
  const start = weekStart(id);
  return weekId(new Date(start.getFullYear(), start.getMonth(), start.getDate() + delta * 7));
}
