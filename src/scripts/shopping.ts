import { initGate } from './auth-gate';
import { initWeekNav } from './week-nav';
import aisleMap from '../../data/aisles.json';
import { addExtra, removeExtra, setChecked, setExtraChecked, watchWeek } from '../lib/planner-store';
import type { WeekDoc } from '../lib/plan-types';
import type { Ingredient } from '../lib/schema';
import { AISLE_ORDER, buildShoppingList, formatAmounts, type Aisle } from '../lib/shopping';

type FullRecipe = { slug: string; title: string; ingredients: Ingredient[] };

const AISLE_NAMES: Record<Aisle, string> = {
  produce: 'Produce', dairy: 'Dairy & eggs', 'meat-fish': 'Meat & fish', pantry: 'Pantry', other: 'Other',
};
const aisles = aisleMap as Record<string, Aisle>;

const gate = document.querySelector<HTMLElement>('[data-auth-gate]')!;
const listEl = document.querySelector<HTMLElement>('[data-shop-list]')!;
const extrasEl = document.querySelector<HTMLElement>('[data-extras]')!;
const statusEl = document.querySelector<HTMLElement>('[data-shop-status]')!;
const missingEl = document.querySelector<HTMLElement>('[data-shop-missing]')!;
const extraForm = document.querySelector<HTMLFormElement>('[data-extra-form]')!;
const extraInput = extraForm.querySelector<HTMLInputElement>('input')!;

let recipes: Map<string, FullRecipe> | undefined;
let plan: WeekDoc | undefined;
let unwatch: (() => void) | undefined;
let allowed = false;

const setStatus = (msg: string, error = false) => {
  statusEl.textContent = msg;
  statusEl.classList.toggle('error', error);
};
const save = (p: Promise<unknown>) =>
  p.catch(() => {
    setStatus('Couldn’t save that change. Check your connection and try again.', true);
    render(); // put checkboxes back to the stored state
  });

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

function render(): void {
  if (!plan || !recipes) return;
  const { lines, missing } = buildShoppingList(plan, recipes, aisles);
  const checked = new Set(plan.shopping.checked);

  missingEl.hidden = missing.length === 0;
  missingEl.textContent = missing.length
    ? `${missing.length === 1 ? 'A planned recipe is' : 'Some planned recipes are'} no longer in the cookbook, so ${missing.length === 1 ? 'it is' : 'they are'} left out: ${missing.join(', ')}.`
    : '';

  if (!lines.length && missing.length) {
    listEl.replaceChildren();
  } else if (!lines.length) {
    const a = el('a', { href: `/planner/?w=${week()}` }, 'Plan some meals');
    listEl.replaceChildren(el('p', { class: 'muted empty' }, 'No recipes planned this week yet. ', a, ' and their ingredients will show up here.'));
  } else {
    listEl.replaceChildren(
      ...AISLE_ORDER.filter((a) => lines.some((l) => l.aisle === a)).map((aisle) => {
        const ul = el('ul', { class: 'shop-list' });
        for (const line of lines.filter((l) => l.aisle === aisle)) {
          const box = el('input', { type: 'checkbox', checked: checked.has(line.item) });
          box.addEventListener('change', () => save(setChecked(week(), line.item, box.checked)));
          const amount = formatAmounts(line.amounts);
          const label = el('label', {}, box, el('span', { class: 'shop-item' }, line.item), amount ? el('span', { class: 'shop-qty' }, amount) : '');
          const li = el('li', {}, label, el('span', { class: 'shop-recipes' }, line.recipes.join(' · ')));
          li.dataset.line = line.item;
          ul.append(li);
        }
        const id = `aisle-${aisle}`;
        const section = el('section', { class: 'aisle' }, el('h2', { id }, AISLE_NAMES[aisle]), ul);
        section.setAttribute('aria-labelledby', id);
        return section;
      }),
    );
  }

  extrasEl.replaceChildren(
    ...plan.shopping.extras.map((x) => {
      const box = el('input', { type: 'checkbox', checked: x.checked });
      box.addEventListener('change', () => save(setExtraChecked(week(), x.id, box.checked)));
      const remove = el('button', { type: 'button', class: 'icon-btn small', title: 'Remove' }, '×');
      remove.setAttribute('aria-label', `Remove ${x.text}`);
      remove.addEventListener('click', () => {
        remove.disabled = true;
        extraInput.focus();
        save(removeExtra(week(), x.id));
      });
      return el('li', { class: 'extra' }, el('label', {}, box, el('span', { class: 'shop-item' }, x.text)), remove);
    }),
  );
}

function watch(): void {
  unwatch?.();
  plan = undefined;
  listEl.replaceChildren();
  extrasEl.replaceChildren();
  missingEl.hidden = true;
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
  if (allowed) watch();
});

extraForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = extraInput.value.trim();
  if (!text) return;
  extraInput.value = '';
  save(addExtra(week(), text));
});

fetch('/recipes-full.json')
  .then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<FullRecipe[]>;
  })
  .then((list) => {
    recipes = new Map(list.map((r) => [r.slug, r]));
    if (plan) setStatus('');
    render();
  })
  .catch(() => setStatus('Couldn’t load the recipes. Try reloading the page.', true));

initGate(gate, () => {
  allowed = true;
  watch();
  return () => {
    allowed = false;
    unwatch?.();
    unwatch = undefined;
    plan = undefined;
    listEl.replaceChildren();
    extrasEl.replaceChildren();
  };
});
