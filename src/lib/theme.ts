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
