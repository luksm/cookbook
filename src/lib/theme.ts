export type Theme = 'light' | 'dark';
export type Units = 'original' | 'metric';

/** localStorage keys, remembered per device. */
export const THEME_KEY = 'theme';
export const UNITS_KEY = 'units';

/** A stored choice wins; otherwise follow the system setting. */
export function resolveTheme(stored: Theme | null, systemDark: boolean): Theme {
  if (stored === 'light' || stored === 'dark') return stored;
  return systemDark ? 'dark' : 'light';
}

/**
 * Inline <head> script: sets data-theme before first paint (no flash).
 * Reuses resolveTheme's own source so the rule lives in one place.
 */
export const themeBootScript = `(function(){var resolve=${resolveTheme.toString()};var s=null;try{s=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}document.documentElement.dataset.theme=resolve(s,matchMedia('(prefers-color-scheme: dark)').matches)})();`;

/** App icon follows the time of day: light from 06:00 to 17:59 local time, dark otherwise. */
export function iconVariant(hour: number): Theme {
  return hour >= 6 && hour < 18 ? 'light' : 'dark';
}

/**
 * Inline <head> script, placed after the icon/manifest <link>s: each link carries
 * its href template in data-icon ("{v}" → light|dark). The static href is the
 * light one, so no-JS visitors still get icons.
 */
export const iconBootScript = `(function(){var pick=${iconVariant.toString()};var v=pick(new Date().getHours());document.querySelectorAll('link[data-icon]').forEach(function(l){l.href=l.dataset.icon.replace('{v}',v)})})();`;
