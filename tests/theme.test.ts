import { describe, it, expect } from 'vitest';
import { resolveTheme, themeBootScript } from '../src/lib/theme';

describe('resolveTheme', () => {
  it('follows the system when nothing is stored', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
  });

  it('prefers the stored choice over the system', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('themeBootScript', () => {
  it('sets data-theme from storage before paint', () => {
    const root = { dataset: {} as Record<string, string> };
    const run = new Function('localStorage', 'matchMedia', 'document', themeBootScript);
    run({ getItem: () => 'dark' }, () => ({ matches: false }), { documentElement: root });
    expect(root.dataset.theme).toBe('dark');
  });
});
