import { afterEach, describe, expect, it, vi } from 'vitest';

import { spellWhen } from './spellWhen';

// Built in local time, so "yesterday" is a calendar day wherever this runs.
const NOW = new Date(2026, 8, 26, 15, 0, 0);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('spellWhen', () => {
  it.each([
    ['just now', new Date(2026, 8, 26, 14, 59, 30)],
    ['1 minute ago', new Date(2026, 8, 26, 14, 59, 0)],
    ['45 minutes ago', new Date(2026, 8, 26, 14, 15, 0)],
    ['59 minutes ago', new Date(2026, 8, 26, 14, 1, 0)],
    ['today', new Date(2026, 8, 26, 14, 0, 0)],
    ['today', new Date(2026, 8, 26, 0, 0, 0)],
    ['yesterday', new Date(2026, 8, 25, 23, 59, 59)],
    ['yesterday', new Date(2026, 8, 25, 0, 0, 0)],
    ['2 days ago', new Date(2026, 8, 24, 23, 59, 59)],
    ['3 days ago', new Date(2026, 8, 23, 9, 0, 0)],
    ['6 days ago', new Date(2026, 8, 20, 0, 0, 0)],
    ['Sep 19', new Date(2026, 8, 19, 23, 59, 59)],
    ['Sep 12', new Date(2026, 8, 12, 9, 0, 0)],
    ['Dec 31, 2025', new Date(2025, 11, 31, 9, 0, 0)],
  ])('says “%s” of %s', (words, then) => {
    expect(spellWhen(then, NOW)).toBe(words);
  });

  it('keeps the minutes of the last hour across midnight', () => {
    const now = new Date(2026, 8, 26, 0, 20, 0);
    expect(spellWhen(new Date(2026, 8, 25, 23, 50, 0), now)).toBe(
      '30 minutes ago'
    );
    expect(spellWhen(new Date(2026, 8, 25, 23, 20, 0), now)).toBe('yesterday');
  });

  it('says how many days ago over the turn of a year', () => {
    const now = new Date(2026, 0, 2, 9, 0, 0);
    expect(spellWhen(new Date(2025, 11, 30, 21, 0, 0), now)).toBe('3 days ago');
  });

  // Berlin's day of 23 hours is 29 March 2026, its day of 25 is 25 October.
  it.each([
    ['yesterday', '2026-03-28T23:00+01:00', '2026-03-29T23:00+02:00'],
    ['2 days ago', '2026-03-28T00:00+01:00', '2026-03-30T00:00+02:00'],
    ['6 days ago', '2026-03-27T00:00+01:00', '2026-04-02T00:00+02:00'],
    ['yesterday', '2026-10-24T00:00+02:00', '2026-10-25T23:00+01:00'],
    ['Oct 20', '2026-10-20T23:00+02:00', '2026-10-27T00:00+01:00'],
  ])('says “%s” of %s across a clock change', (words, then, now) => {
    vi.stubEnv('TZ', 'Europe/Berlin');
    expect(spellWhen(new Date(then), new Date(now))).toBe(words);
  });
});
