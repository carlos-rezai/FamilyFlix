import { describe, it, expect } from 'vitest';

import * as utils from '@/utils';
import { shownRating } from './shownRating';

/**
 * 26, TMDB ratings (issue #370), and 82, Precise ratings, Phase 3 (issue
 * #773): the one client reading of the **Shown rating**, in **Points**. The
 * household Rating when one is stored, `0` included, else, while the
 * preference is on and a score is held, the TMDB score carried unrounded,
 * else nothing.
 */
describe('shownRating', () => {
  it('gives the household Rating over any score', () => {
    expect(shownRating(6, 9.1, true)).toEqual({
      points: 6,
      source: 'household',
    });
  });

  it('gives a stored 0 as the household Rating, never falling through to TMDB', () => {
    expect(shownRating(0, 8.2, true)).toEqual({
      points: 0,
      source: 'household',
    });
  });

  it('gives the household Rating with the preference off too', () => {
    expect(shownRating(4, 8.2, false)).toEqual({
      points: 4,
      source: 'household',
    });
  });

  it('carries the TMDB score unrounded with no Rating, a score held and the preference on', () => {
    expect(shownRating(null, 7.4, true)).toEqual({
      points: 7.4,
      source: 'tmdb',
    });
  });

  it('keeps a score on the half as it is, rounding nothing', () => {
    expect(shownRating(null, 6.5, true)).toEqual({
      points: 6.5,
      source: 'tmdb',
    });
  });

  it('gives null with no Rating while the preference is off', () => {
    expect(shownRating(null, 7.4, false)).toBeNull();
  });

  it('gives null with no Rating and no score held', () => {
    expect(shownRating(null, null, true)).toBeNull();
  });

  it('retires tmdbRating from the utils', () => {
    expect('tmdbRating' in utils).toBe(false);
  });
});
