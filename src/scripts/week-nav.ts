import { parseWeekParam, weekLabel } from '../lib/planner-view';
import { shiftWeek, weekId } from '../lib/week';

/** The week in the URL (`?w=`), or the current week. */
export const currentWeekParam = (): string => parseWeekParam(location.search, new Date());

/**
 * Wire the WeekNav links. Navigation stays on the page (pushState) and calls
 * `onChange` with the new week; the links are real URLs for new tabs / no JS.
 */
export function initWeekNav(onChange: (week: string) => void): () => string {
  let week = currentWeekParam();
  const nav = document.querySelector<HTMLElement>('[data-week-nav]')!;
  const prev = nav.querySelector<HTMLAnchorElement>('[data-week-prev]')!;
  const next = nav.querySelector<HTMLAnchorElement>('[data-week-next]')!;
  const label = nav.querySelector<HTMLElement>('[data-week-label]')!;
  const thisWeek = nav.querySelector<HTMLAnchorElement>('[data-week-this]')!;

  const paint = () => {
    prev.href = `?w=${shiftWeek(week, -1)}`;
    next.href = `?w=${shiftWeek(week, 1)}`;
    const now = weekId(new Date());
    thisWeek.href = `?w=${now}`;
    thisWeek.hidden = week === now;
    label.textContent = week === now ? `This week · ${weekLabel(week)}` : weekLabel(week);
    for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-week-link]')) {
      a.href = `${a.pathname}?w=${week}`;
    }
  };

  const go = (to: string, push: boolean) => {
    if (to === week && push) return;
    week = to;
    if (push) history.pushState(null, '', `?w=${week}`);
    paint();
    onChange(week);
  };

  for (const a of [prev, next, thisWeek]) {
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      go(parseWeekParam(new URL(a.href).search, new Date()), true);
    });
  }
  addEventListener('popstate', () => go(currentWeekParam(), false));

  paint();
  return () => week;
}
