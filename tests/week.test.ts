import { describe, it, expect } from 'vitest';
import { weekId, weekStart, shiftWeek, DAYS } from '../src/lib/week';

describe('week helpers', () => {
  it('weekId handles year boundaries', () => {
    expect(weekId(new Date(2026, 11, 31))).toBe('2026-W53');
    expect(weekId(new Date(2027, 0, 1))).toBe('2026-W53');
    expect(weekId(new Date(2027, 0, 4))).toBe('2027-W01');
    expect(weekId(new Date(2026, 10, 30))).toBe('2026-W49');
  });
  it('shiftWeek crosses year boundary both ways', () => {
    expect(shiftWeek('2026-W53', 1)).toBe('2027-W01');
    expect(shiftWeek('2027-W01', -1)).toBe('2026-W53');
    expect(shiftWeek('2026-W49', 0)).toBe('2026-W49');
  });
  it('weekStart is local Monday 00:00', () => {
    const d = weekStart('2027-W01');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2027, 0, 4]);
    expect(d.getDay()).toBe(1);
    expect(d.getHours()).toBe(0);
  });
  it('DAYS starts on monday', () => {
    expect(DAYS[0]).toBe('mon');
    expect(DAYS).toHaveLength(7);
  });
});
