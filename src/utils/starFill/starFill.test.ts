import { describe, it, expect } from 'vitest';

import { starFill } from './starFill';

/** Every star's fill for one rating, left to right. */
const strip = (percent: number | null) =>
  [1, 2, 3, 4, 5].map((nth) => starFill(percent, nth));

/**
 * 82, Precise ratings, Phase 2 (issue #772): how full star `nth` is drawn,
 * as 0–100 of itself, for a 0–100 percent. Both strips read it, so a score
 * is drawn at the exact value, never rounded to a half.
 */
describe('starFill', () => {
  it('fills whole stars up to a whole-star rating and none past it', () => {
    expect(strip(80)).toEqual([100, 100, 100, 100, 0]);
  });

  it('draws a household 3½ ★ as a clean half of the fourth star', () => {
    expect(strip(70)).toEqual([100, 100, 100, 50, 0]);
  });

  it('fills a fractional score exactly: 54 is two stars and 70% of the third', () => {
    const [first, second, third, fourth, fifth] = strip(54);

    expect(first).toBe(100);
    expect(second).toBe(100);
    expect(third).toBeCloseTo(70, 6);
    expect(fourth).toBe(0);
    expect(fifth).toBe(0);
  });

  it('never rounds a fraction away: 53.5 fills 67.5% of the third star', () => {
    expect(starFill(53.5, 3)).toBeCloseTo(67.5, 6);
  });

  it('fills nothing for an unrated (null) score', () => {
    expect(strip(null)).toEqual([0, 0, 0, 0, 0]);
  });

  it('fills nothing for a score of nought and everything for 100', () => {
    expect(strip(0)).toEqual([0, 0, 0, 0, 0]);
    expect(strip(100)).toEqual([100, 100, 100, 100, 100]);
  });

  it('clamps a score past either end of the scale', () => {
    expect(strip(-20)).toEqual([0, 0, 0, 0, 0]);
    expect(strip(140)).toEqual([100, 100, 100, 100, 100]);
  });
});
