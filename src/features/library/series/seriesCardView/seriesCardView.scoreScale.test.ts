import { describe, it, expect } from 'vitest';

import { seriesCardView } from './seriesCardView';
import type { CardPreferences, Series } from '@/types';

/**
 * 83, Rating bands, Phase 3 (issue #780): `seriesCardView` sets the card's
 * `scoreScale` from `CardPreferences.halfStarBands`, `view`'s rule:
 * `'percent'` while it is on and `'points'` while it is off.
 */

function makeSeries(overrides: Partial<Series> = {}): Series {
  return {
    id: 's1',
    tmdbId: null,
    title: 'Harbor & Vine',
    year: 2021,
    endYear: null,
    synopsis: null,
    creator: 'Mara Quinn',
    cast: [],
    rating: 8,
    isFavorite: false,
    posterPath: null,
    backdropPath: null,
    originalTitle: null,
    tmdbScore: null,
    genres: [],
    watched: false,
    videoQuality: null,
    createdAt: '2026-09-23T00:00:00.000Z',
    updatedAt: '2026-09-23T00:00:00.000Z',
    ...overrides,
  };
}

/** The Card preferences with Half-star bands as given. */
const preferences = (
  halfStarBands: boolean,
  tmdbRatings: boolean,
  qualityTags: boolean
) => ({ tmdbRatings, qualityTags, halfStarBands }) as CardPreferences;

/** The card's scale, read off the view model. */
const scaleOf = (vm: ReturnType<typeof seriesCardView>) =>
  (vm as ReturnType<typeof seriesCardView> & { scoreScale?: unknown })
    .scoreScale;

describe('seriesCardView: scoreScale', () => {
  it("is 'percent' while halfStarBands is on, and 'points' while off", () => {
    for (const tmdbRatings of [true, false]) {
      for (const qualityTags of [true, false]) {
        const series = makeSeries({ rating: 7, tmdbScore: 8.7 });

        expect(
          scaleOf(
            seriesCardView(series, preferences(true, tmdbRatings, qualityTags))
          )
        ).toBe('percent');
        expect(
          scaleOf(
            seriesCardView(series, preferences(false, tmdbRatings, qualityTags))
          )
        ).toBe('points');
      }
    }
  });

  it('leaves the Shown rating as it was under either scale', () => {
    const series = makeSeries({ rating: null, tmdbScore: 8.7 });

    for (const halfStarBands of [true, false]) {
      const vm = seriesCardView(
        series,
        preferences(halfStarBands, true, false)
      );
      expect(vm.rating).toBeCloseTo(87, 6);
      expect(vm.ratingSource).toBe('tmdb');
    }
  });
});
