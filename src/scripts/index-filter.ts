import { EMPTY_FILTER, filterRecipes, parseFilter, serializeFilter, MAX_MINUTES, type FilterState, type MaxMinutes } from '../lib/filter';
import { fold } from '../lib/slug';
import type { RecipeSummary } from '../lib/summary';
import type { Course, Lang } from '../lib/units';

const form = document.querySelector<HTMLFormElement>('[data-filters]');
const dataEl = document.getElementById('recipe-index');

if (form && dataEl) {
  const recipes = JSON.parse(dataEl.textContent ?? '[]') as RecipeSummary[];
  const knownItems = new Map<string, string>();
  for (const r of recipes) for (const i of r.items) knownItems.set(fold(i), i);

  const cards = new Map<string, HTMLElement>();
  for (const el of document.querySelectorAll<HTMLElement>('[data-card]')) cards.set(el.dataset.slug!, el);

  const q = form.querySelector<HTMLInputElement>('#f-q')!;
  const toggle = form.querySelector<HTMLButtonElement>('[data-filters-toggle]')!;
  const panel = form.querySelector<HTMLElement>('#filter-panel')!;
  const countEl = form.querySelector<HTMLElement>('[data-filter-count]')!;
  const noResults = document.querySelector<HTMLElement>('[data-no-results]');
  const picked: Record<'in' | 'out', string[]> = { in: [], out: [] };

  const checkedValues = (name: string) =>
    [...form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]:checked`)].map((i) => i.value);

  const readForm = (): FilterState => {
    const max = Number(form.querySelector<HTMLInputElement>('input[name="max"]:checked')?.value);
    return {
      q: q.value,
      include: picked.in,
      exclude: picked.out,
      maxMinutes: (MAX_MINUTES as readonly number[]).includes(max) ? (max as MaxMinutes) : null,
      courses: checkedValues('course') as Course[],
      categories: checkedValues('cat'),
      cuisines: checkedValues('cuisine'),
      langs: checkedValues('lang') as Lang[],
    };
  };

  const writeForm = (f: FilterState) => {
    q.value = f.q;
    picked.in = [...f.include];
    picked.out = [...f.exclude];
    const sets: Record<string, string[]> = {
      course: f.courses, cat: f.categories, cuisine: f.cuisines, lang: f.langs,
    };
    for (const [name, values] of Object.entries(sets)) {
      for (const box of form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)) {
        box.checked = values.includes(box.value);
      }
    }
    for (const radio of form.querySelectorAll<HTMLInputElement>('input[name="max"]')) {
      radio.checked = radio.value === (f.maxMinutes === null ? '' : String(f.maxMinutes));
    }
    renderPicked();
  };

  const renderPicked = () => {
    for (const key of ['in', 'out'] as const) {
      const list = form.querySelector<HTMLElement>(`[data-ingredient-group="${key}"] [data-picked]`)!;
      list.replaceChildren(
        ...picked[key].map((item) => {
          const li = document.createElement('li');
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `chip ${key === 'out' ? 'exclude' : ''}`;
          b.textContent = `${item} ×`;
          b.setAttribute('aria-label', `Remove ${item}`);
          b.addEventListener('click', () => {
            picked[key] = picked[key].filter((x) => x !== item);
            renderPicked();
            apply();
          });
          li.append(b);
          return li;
        }),
      );
    }
  };

  const activeCount = (f: FilterState) =>
    f.include.length + f.exclude.length + (f.maxMinutes ? 1 : 0) +
    f.courses.length + f.categories.length + f.cuisines.length + f.langs.length;

  const apply = () => {
    const f = readForm();
    const shown = new Set(filterRecipes(recipes, f).map((r) => r.slug));
    for (const [slug, el] of cards) (el.closest('li') ?? el).hidden = !shown.has(slug);
    if (noResults) noResults.hidden = shown.size > 0;
    const n = activeCount(f);
    countEl.textContent = n ? ` (${n})` : '';
    const qs = serializeFilter(f).toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  };

  for (const key of ['in', 'out'] as const) {
    const group = form.querySelector<HTMLElement>(`[data-ingredient-group="${key}"]`)!;
    const input = group.querySelector<HTMLInputElement>('input')!;
    const hint = group.querySelector<HTMLElement>('[data-hint]')!;
    const add = () => {
      const raw = input.value.trim();
      if (!raw) return;
      const item = knownItems.get(fold(raw));
      if (!item) {
        hint.textContent = `No recipe uses “${raw}”. Pick a name from the list.`;
        return;
      }
      hint.textContent = '';
      if (!picked[key].includes(item)) picked[key].push(item);
      input.value = '';
      renderPicked();
      apply();
    };
    group.querySelector('[data-add]')!.addEventListener('click', add);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); add(); }
    });
    input.addEventListener('input', () => { hint.textContent = ''; });
  }

  form.addEventListener('input', (e) => {
    if ((e.target as HTMLElement).closest('[data-ingredient-group]')) return;
    apply();
  });
  form.querySelector('[data-clear]')!.addEventListener('click', () => {
    writeForm({ ...EMPTY_FILTER, q: q.value });
    apply();
  });

  const setOpen = (open: boolean) => {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));

  const initial = parseFilter(new URLSearchParams(location.search));
  writeForm(initial);
  apply();
}
