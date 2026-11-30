// Loaded on demand by AddToPlanner.astro; this is what pulls in Firebase.
import { initGate } from './auth-gate';
import { addItem } from '../lib/planner-store';
import type { Meal } from '../lib/plan-types';
import { DAY_NAMES, dayDate, shortDate } from '../lib/planner-view';
import { DAYS, shiftWeek, weekId, type Day } from '../lib/week';

export function initAddToPlanner(dialog: HTMLDialogElement, slug: string): void {
  dialog.querySelector<HTMLElement>('[data-atp-load-error]')!.textContent = '';
  const form = dialog.querySelector<HTMLFormElement>('[data-atp-form]')!;
  const weekSel = form.querySelector<HTMLSelectElement>('[data-atp-week]')!;
  const daySel = form.querySelector<HTMLSelectElement>('[data-atp-day]')!;
  const mealSel = form.querySelector<HTMLSelectElement>('[data-atp-meal]')!;
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const done = form.querySelector<HTMLElement>('[data-atp-done]')!;

  const now = new Date();
  const thisWeek = weekId(now);
  const nextWeek = shiftWeek(thisWeek, 1);
  weekSel.replaceChildren(
    new Option(`This week (from ${shortDate(dayDate(thisWeek, 0))})`, thisWeek),
    new Option(`Next week (from ${shortDate(dayDate(nextWeek, 0))})`, nextWeek),
  );
  daySel.value = DAYS[(now.getDay() + 6) % 7]!;

  form.addEventListener('change', () => {
    done.replaceChildren();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const week = weekSel.value;
    const day = daySel.value as Day;
    const meal = mealSel.value as Meal;
    submit.disabled = true;
    done.textContent = 'Adding…';
    try {
      await addItem(week, day, meal, { kind: 'recipe', slug });
      const link = Object.assign(document.createElement('a'), {
        href: `/planner/?w=${week}`,
        textContent: 'Open the planner',
      });
      done.replaceChildren(`Added to ${DAY_NAMES[day]} ${meal}. `, link);
    } catch {
      done.textContent = 'Couldn’t add it. Check your connection and try again.';
    } finally {
      submit.disabled = false;
    }
  });

  initGate(dialog.querySelector<HTMLElement>('[data-auth-gate]')!, () => () => {});
}
