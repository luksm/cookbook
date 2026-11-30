import { UNITS_KEY, type Units } from '../lib/theme';

/**
 * Swaps convertible ingredient lines to "≈ 60 g · ½ cup flour" (metric first,
 * original muted). Lines without data-metric are never touched.
 */
const btn = document.querySelector<HTMLButtonElement>('[data-grams-toggle]');

if (btn) {
  const lines = [...document.querySelectorAll<HTMLElement>('[data-ingredient][data-metric]')];

  const show = (units: Units) => {
    const metric = units === 'metric';
    btn.setAttribute('aria-pressed', String(metric));
    for (const li of lines) {
      const line = li.querySelector<HTMLElement>('.line')!;
      const original = line.dataset.original ?? line.textContent ?? '';
      line.dataset.original = original;
      if (metric) {
        const m = document.createElement('span');
        m.className = 'metric';
        m.textContent = li.dataset.metric!;
        const o = document.createElement('span');
        o.className = 'orig-note';
        o.textContent = ` · ${original}`;
        line.replaceChildren(m, o);
      } else {
        line.replaceChildren(original);
      }
    }
  };

  let units: Units = 'original';
  try { if (localStorage.getItem(UNITS_KEY) === 'metric') units = 'metric'; } catch { /* ignore */ }
  if (units === 'metric') show(units);

  btn.addEventListener('click', () => {
    units = units === 'metric' ? 'original' : 'metric';
    show(units);
    try { localStorage.setItem(UNITS_KEY, units); } catch { /* ignore */ }
  });
}
