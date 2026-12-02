import { initGate } from './auth-gate';
import { initWeekNav } from './week-nav';
import { addItem, removeItem, watchWeek } from '../lib/planner-store';
import { MEALS, type Meal, type PlanItem, type WeekDoc } from '../lib/plan-types';
import { DAY_NAMES, dayDate, pairingChips, shortDate, type PlannerRecipe } from '../lib/planner-view';
import { fold } from '../lib/slug';
import { DAYS, weekId, type Day } from '../lib/week';

const MEAL_NAMES: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
const MISSING = 'Recipe no longer in the cookbook';
const PICKER_MAX = 8;

const gate = document.querySelector<HTMLElement>('[data-auth-gate]')!;
const grid = document.querySelector<HTMLElement>('[data-plan-grid]')!;
const statusEl = document.querySelector<HTMLElement>('[data-plan-status]')!;

let recipes: Map<string, PlannerRecipe> | undefined;
let plan: WeekDoc | undefined;
let unwatch: (() => void) | undefined;
let allowed = false;
/** The meal whose "+ add" form is open, and what has been typed into it. */
let open: { day: Day; meal: Meal; query: string } | undefined;
/** Selector to focus after the next render (keeps keyboard users in place). */
let focusAfter: string | undefined;

const setStatus = (msg: string, error = false) => {
  statusEl.textContent = msg;
  statusEl.classList.toggle('error', error);
};

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const { class: cls, ...rest } = props;
  const e = Object.assign(document.createElement(tag), rest);
  if (cls) e.className = cls;
  e.append(...children);
  return e;
};

const mealSel = (day: Day, meal: Meal) => `[data-meal="${day}-${meal}"]`;

function save(p: Promise<unknown>): void {
  p.catch(() => setStatus('Couldn’t save that change. Check your connection and try again.', true));
}

const recipeTitle = (slug: string) => recipes?.get(slug)?.title;
const itemLabel = (i: PlanItem) => (i.kind === 'text' ? i.text : (recipeTitle(i.slug) ?? i.slug));

function add(day: Day, meal: Meal, item: PlanItem) {
  open = undefined;
  focusAfter = `${mealSel(day, meal)} [data-add-toggle]`;
  render();
  save(addItem(week(), day, meal, item));
}

function renderItem(day: Day, meal: Meal, item: PlanItem, index: number): HTMLLIElement {
  const where = `${DAY_NAMES[day]} ${meal}`;
  let body: Node;
  if (item.kind === 'text') body = el('span', { class: 'plan-text' }, item.text);
  else if (recipes?.has(item.slug)) body = el('a', { href: `/r/${item.slug}/` }, recipeTitle(item.slug)!);
  else body = el('span', { class: 'plan-missing' }, MISSING, el('span', { class: 'muted' }, ` (${item.slug})`));

  const remove = el('button', { type: 'button', class: 'icon-btn small', title: 'Remove' }, '×');
  remove.setAttribute('aria-label', `Remove ${itemLabel(item)} from ${where}`);
  remove.addEventListener('click', () => {
    remove.disabled = true;
    focusAfter = `${mealSel(day, meal)} [data-add-toggle]`;
    save(removeItem(week(), day, meal, index, item));
  });
  return el('li', { class: 'plan-item' }, body, remove);
}

function renderPicker(day: Day, meal: Meal, query: string): HTMLFormElement {
  const id = `add-${day}-${meal}`;
  const input = el('input', {
    id, type: 'text', class: 'field', value: query, autocomplete: 'off',
    placeholder: 'Search recipes or write a note',
  });
  input.dataset.addInput = '';
  const list = el('ul', { class: 'picker' });
  const fill = () => {
    const q = fold(input.value.trim());
    const matches = [...(recipes?.values() ?? [])]
      .filter((r) => fold(r.title).includes(q))
      .sort((a, b) => a.title.localeCompare(b.title))
      .slice(0, PICKER_MAX);
    list.replaceChildren(
      ...matches.map((r) => {
        const b = el('button', { type: 'button', class: 'picker-option' }, r.title, el('span', { class: 'muted' }, ` · ${r.course}`));
        b.addEventListener('click', () => add(day, meal, { kind: 'recipe', slug: r.slug }));
        return el('li', {}, b);
      }),
    );
  };
  input.addEventListener('input', () => {
    if (open) open.query = input.value;
    fill();
  });
  fill();

  const cancel = el('button', { type: 'button', class: 'btn btn-small' }, 'Cancel');
  const close = () => {
    open = undefined;
    focusAfter = `${mealSel(day, meal)} [data-add-toggle]`;
    render();
  };
  cancel.addEventListener('click', close);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  const form = el(
    'form',
    { class: 'add-form' },
    el('label', { htmlFor: id, class: 'visually-hidden' }, `Add to ${DAY_NAMES[day]} ${meal}`),
    input,
    list,
    el('div', { class: 'add-actions' }, el('button', { type: 'submit', class: 'btn btn-small btn-ink' }, 'Add note'), cancel),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    const exact = [...(recipes?.values() ?? [])].find((r) => fold(r.title) === fold(text));
    add(day, meal, exact ? { kind: 'recipe', slug: exact.slug } : { kind: 'text', text });
  });
  return form;
}

function renderMeal(day: Day, meal: Meal, items: PlanItem[]): HTMLElement {
  const box = el('div', { class: 'meal' });
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', `${DAY_NAMES[day]} ${meal}`);
  box.dataset.meal = `${day}-${meal}`;

  const isOpen = open?.day === day && open.meal === meal;
  const toggle = el('button', { type: 'button', class: 'add-btn' }, '+ add');
  toggle.dataset.addToggle = '';
  toggle.setAttribute('aria-expanded', String(isOpen));
  toggle.addEventListener('click', () => {
    open = isOpen ? undefined : { day, meal, query: '' };
    focusAfter = isOpen ? `${mealSel(day, meal)} [data-add-toggle]` : `${mealSel(day, meal)} [data-add-input]`;
    render();
  });
  box.append(el('div', { class: 'meal-head' }, el('h3', { class: 'meal-name' }, MEAL_NAMES[meal]), toggle));

  if (items.length) box.append(el('ul', { class: 'plan-items' }, ...items.map((it, i) => renderItem(day, meal, it, i))));

  const chips = recipes ? pairingChips(items, recipes) : [];
  if (chips.length) {
    const ul = el('ul', { class: 'pair-chips' });
    ul.setAttribute('aria-label', 'Goes well with');
    for (const slug of chips) {
      const title = recipeTitle(slug)!;
      const b = el('button', { type: 'button', class: 'chip chip-btn' }, `+ ${title}`);
      b.setAttribute('aria-label', `Add ${title} to ${DAY_NAMES[day]} ${meal}`);
      b.addEventListener('click', () => {
        b.disabled = true;
        save(addItem(week(), day, meal, { kind: 'recipe', slug }));
      });
      ul.append(el('li', {}, b));
    }
    box.append(ul);
  }

  if (isOpen) box.append(renderPicker(day, meal, open!.query));
  return box;
}

function render(): void {
  if (!plan || !recipes) return;
  const now = new Date();
  const today = week() === weekId(now) ? DAYS[(now.getDay() + 6) % 7] : undefined;
  const days = DAYS.map((day, n) => {
    const head = el('h2', { class: 'day-name' }, DAY_NAMES[day], ' ', el('span', { class: 'day-date' }, shortDate(dayDate(week(), n))));
    const section = el('section', { class: day === today ? 'day today' : 'day' }, head);
    section.setAttribute('aria-label', DAY_NAMES[day]);
    if (day === today) section.setAttribute('aria-current', 'date');
    section.append(...MEALS.map((m) => renderMeal(day, m, plan!.days[day][m])));
    return section;
  });

  // Keep a half-typed query and caret when a remote update re-renders.
  const active = document.activeElement as HTMLInputElement | null;
  const typing = active?.matches?.('[data-add-input]') ? active.selectionStart : null;
  grid.replaceChildren(...days);
  const target = focusAfter ?? (typing !== null ? '[data-add-input]' : undefined);
  focusAfter = undefined;
  const f = target ? grid.querySelector<HTMLElement>(target) : null;
  if (f) {
    f.focus();
    if (f instanceof HTMLInputElement && typing !== null) f.setSelectionRange(typing, typing);
  }
}

function watch(): void {
  unwatch?.();
  plan = undefined;
  grid.replaceChildren();
  setStatus('Loading the week…');
  const w = week();
  unwatch = watchWeek(
    w,
    (doc) => {
      if (w !== week()) return;
      plan = doc;
      if (recipes) setStatus('');
      render();
    },
    (e) => setStatus(`Couldn’t load this week (${e.code}). Try reloading, or sign out and in again.`, true),
  );
}

const week = initWeekNav(() => {
  open = undefined;
  if (allowed) watch();
});

fetch('/recipes.json')
  .then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<PlannerRecipe[]>;
  })
  .then((list) => {
    recipes = new Map(list.map((r) => [r.slug, { slug: r.slug, title: r.title, course: r.course, pairings: r.pairings }]));
    if (plan) setStatus('');
    render();
  })
  .catch(() => setStatus('Couldn’t load the recipe list. Try reloading the page.', true));

initGate(gate, () => {
  allowed = true;
  watch();
  return () => {
    allowed = false;
    unwatch?.();
    unwatch = undefined;
    plan = undefined;
    open = undefined;
    grid.replaceChildren();
  };
});
