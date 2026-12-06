import { describe, it, expect } from 'vitest';

import { view } from './view';
import type { CardPreferences } from '@/types';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';

/**
 * 83, Rating bands, Phase 3 (issue #780): `view` sets the card's
 * `scoreScale` from `CardPreferences.halfStarBands`, `'percent'` while it is
 * on and `'points'` while it is off, whatever the other preferences say.
 */

/** The Card preferences with Half-star bands as given. */
const preferences = (
  halfStarBands: boolean,
  tmdbRatings: boolean,
  qualityTags: boolean
) => ({ tmdbRatings, qualityTags, halfStarBands }) as CardPreferences;

/** The card's scale, read off the view model. */
const scaleOf = (vm: ReturnType<typeof view>) =>
  (vm as ReturnType<typeof view> & { scoreScale?: unknown }).scoreScale;

describe('view: scoreScale', () => {
  it("is 'percent' while halfStarBands is on, and 'points' while off", () => {
    for (const tmdbRatings of [true, false]) {
      for (const qualityTags of [true, false]) {
        const movie = makeMovie({ rating: 7, tmdbScore: 8.7 });

        expect(
          scaleOf(view(movie, preferences(true, tmdbRatings, qualityTags)))
        ).toBe('percent');
        expect(
          scaleOf(view(movie, preferences(false, tmdbRatings, qualityTags)))
        ).toBe('points');
      }
    }
  });

  it('leaves the Shown rating as it was under either scale', () => {
    const movie = makeMovie({ rating: null, tmdbScore: 8.7 });

    for (const halfStarBands of [true, false]) {
      const vm = view(movie, preferences(halfStarBands, true, false));
      expect(vm.rating).toBeCloseTo(87, 6);
      expect(vm.ratingSource).toBe('tmdb');
    }
  });
});
