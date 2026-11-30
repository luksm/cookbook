import { describe, it, expect } from 'vitest';
import { slugify } from '../src/lib/slug';

describe('slugify', () => {
  it('strips diacritics', () => {
    expect(slugify('Bacalhau à Brás')).toBe('bacalhau-a-bras');
  });
  it('trims and drops punctuation', () => {
    expect(slugify('  Pão de Queijo!! ')).toBe('pao-de-queijo');
  });
  it('collapses symbols', () => {
    expect(slugify('Mac & Cheese')).toBe('mac-cheese');
  });
  it('caps at 80 chars without trailing dash', () => {
    const s = slugify('a'.repeat(79) + ' b');
    expect(s.length).toBeLessThanOrEqual(80);
    expect(s.endsWith('-')).toBe(false);
  });
});
