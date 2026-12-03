import { describe, it, expect } from 'vitest';
import { resolveTheme, themeBootScript, iconVariant, iconBootScript } from '../src/lib/theme';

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

describe('iconVariant', () => {
  it('is light during the day and dark at night', () => {
    expect(iconVariant(6)).toBe('light');
    expect(iconVariant(12)).toBe('light');
    expect(iconVariant(17)).toBe('light');
    expect(iconVariant(18)).toBe('dark');
    expect(iconVariant(23)).toBe('dark');
    expect(iconVariant(0)).toBe('dark');
    expect(iconVariant(5)).toBe('dark');
  });
});

describe('iconBootScript', () => {
  it('rewrites the icon links to the variant for the current hour', () => {
    const links = [
      { dataset: { icon: '/manifest-{v}.webmanifest' }, href: '/manifest-light.webmanifest' },
      { dataset: { icon: '/icons/apple-touch-icon-{v}.png' }, href: '' },
    ];
    const doc = { querySelectorAll: () => links };
    const night = class extends Date { getHours() { return 22; } };
    new Function('document', 'Date', iconBootScript)(doc, night);
    expect(links.map((l) => l.href)).toEqual(['/manifest-dark.webmanifest', '/icons/apple-touch-icon-dark.png']);
  });
});
