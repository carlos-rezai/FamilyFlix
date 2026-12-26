import { describe, expect, it } from 'vitest';

import { spellWhen } from './spellWhen';

// Built in local time, so "yesterday" is a calendar day wherever this runs.
const NOW = new Date(2026, 8, 26, 15, 0, 0);

describe('spellWhen', () => {
  it.each([
    ['just now', new Date(2026, 8, 26, 14, 59, 30)],
    ['1 minute ago', new Date(2026, 8, 26, 14, 59, 0)],
    ['45 minutes ago', new Date(2026, 8, 26, 14, 15, 0)],
    ['yesterday', new Date(2026, 8, 25, 23, 0, 0)],
    ['Sep 12', new Date(2026, 8, 12, 9, 0, 0)],
    ['Dec 31, 2025', new Date(2025, 11, 31, 9, 0, 0)],
  ])('says “%s”', (words, then) => {
    expect(spellWhen(then, NOW)).toBe(words);
  });
});
