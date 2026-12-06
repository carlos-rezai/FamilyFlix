import { describe, it, expect } from 'vitest';

import { seriesCardView } from './seriesCardView';
import type { Series } from '@/types';
import { gradientFromId } from '@/utils';

/**
 * 22 — Series (TV), Phase 1 (issue #190): _All series_ is the Library grid of
 * unchanged Poster cards, so each series is mapped to the `PosterCardMovie` a
 * card already renders — the `view` mapper's precedent. Gradient art off the
 * series id when there is no poster, the watched badge when every episode is
 * watched, no progress bar ever: a series carries no resume position.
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

describe('seriesCardView', () => {
  it('carries the id and title through', () => {
    const card = seriesCardView(makeSeries({ id: 's7', title: 'Lighthouse' }), {
      tmdbRatings: false,
      qualityTags: true,
      halfStarBands: false,
    });

    expect(card.id).toBe('s7');
    expect(card.title).toBe('Lighthouse');
  });

  it('falls back to Gradient art off the series id when there is no poster', () => {
    const card = seriesCardView(makeSeries({ id: 's9', posterPath: null }), {
      tmdbRatings: false,
      qualityTags: true,
      halfStarBands: false,
    });

    expect(card.posterUrl).toBeNull();
    const { g1, g2 } = gradientFromId('s9');
    expect(card.g1).toBe(g1);
    expect(card.g2).toBe(g2);
  });

  it('points a held poster at the image route', () => {
    const card = seriesCardView(
      makeSeries({ posterPath: 'harbor-vine-2021/poster.jpg' }),
      { tmdbRatings: false, qualityTags: true, halfStarBands: false }
    );

    expect(card.posterUrl).toBe('/api/images/harbor-vine-2021/poster.jpg');
  });

  it('is watched when every episode is watched, and not otherwise', () => {
    expect(
      seriesCardView(makeSeries({ watched: true }), {
        tmdbRatings: false,
        qualityTags: true,
        halfStarBands: false,
      }).watched
    ).toBe(true);
    expect(
      seriesCardView(makeSeries({ watched: false }), {
        tmdbRatings: false,
        qualityTags: true,
        halfStarBands: false,
      }).watched
    ).toBe(false);
  });

  it('draws no progress — a series has no resume position of its own', () => {
    expect(
      seriesCardView(makeSeries({ watched: false }), {
        tmdbRatings: false,
        qualityTags: true,
        halfStarBands: false,
      }).progress
    ).toBe(0);
  });

  it('scales the rating to a percent, and keeps an unrated series unrated', () => {
    expect(
      seriesCardView(makeSeries({ rating: 8 }), {
        tmdbRatings: false,
        qualityTags: true,
        halfStarBands: false,
      }).rating
    ).toBe(80);
    expect(
      seriesCardView(makeSeries({ rating: null }), {
        tmdbRatings: false,
        qualityTags: true,
        halfStarBands: false,
      }).rating
    ).toBeNull();
  });

  it('carries the favorite flag as favorite', () => {
    expect(
      seriesCardView(makeSeries({ isFavorite: true }), {
        tmdbRatings: false,
        qualityTags: true,
        halfStarBands: false,
      }).favorite
    ).toBe(true);
  });
});

/**
 * 26 — TMDB ratings (issue #370): a series card's rating is the **Shown
 * rating** too, `view`'s rule — and the card is told its `ratingSource`.
 */
describe('seriesCardView — the Shown rating under the TMDB ratings preference', () => {
  it('gives the household Rating and its source over a score, preference on', () => {
    const vm = seriesCardView(makeSeries({ rating: 5, tmdbScore: 9 }), {
      tmdbRatings: true,
      qualityTags: true,
      halfStarBands: false,
    });

    expect(vm.rating).toBe(50);
    expect(vm.ratingSource).toBe('household');
  });

  it('gives the household Rating and its source with the preference off', () => {
    const vm = seriesCardView(makeSeries({ rating: 5, tmdbScore: 9 }), {
      tmdbRatings: false,
      qualityTags: true,
      halfStarBands: false,
    });

    expect(vm.rating).toBe(50);
    expect(vm.ratingSource).toBe('household');
  });

  it('gives the TMDB rating for an unrated series with a score, preference on', () => {
    const vm = seriesCardView(makeSeries({ rating: null, tmdbScore: 8.5 }), {
      tmdbRatings: true,
      qualityTags: true,
      halfStarBands: false,
    });

    expect(vm.rating).toBeCloseTo(85, 6);
    expect(vm.ratingSource).toBe('tmdb');
  });

  it('leaves an unrated series unrated with the preference off', () => {
    const vm = seriesCardView(makeSeries({ rating: null, tmdbScore: 8.5 }), {
      tmdbRatings: false,
      qualityTags: true,
      halfStarBands: false,
    });

    expect(vm.rating).toBeNull();
    expect(vm.ratingSource).toBeNull();
  });

  it('leaves an unrated series with no score unrated, preference on', () => {
    const vm = seriesCardView(makeSeries({ rating: null, tmdbScore: null }), {
      tmdbRatings: true,
      qualityTags: true,
      halfStarBands: false,
    });

    expect(vm.rating).toBeNull();
    expect(vm.ratingSource).toBeNull();
  });
});

/**
 * 70 — Video quality, Phase 3 (issue #667): a series card carries its
 * **Series quality** as the card's `quality`, so the Poster card draws its
 * **Quality tag**; a series with none measured draws no tag.
 */
describe('seriesCardView — the Series quality', () => {
  it('carries the Series quality as the card’s quality, and none when unmeasured', () => {
    expect(
      seriesCardView(makeSeries({ videoQuality: '1080p' }), {
        tmdbRatings: false,
        qualityTags: true,
        halfStarBands: false,
      }).quality
    ).toBe('1080p');
    expect(
      seriesCardView(makeSeries({ videoQuality: 'SD' }), {
        tmdbRatings: true,
        qualityTags: true,
        halfStarBands: false,
      }).quality
    ).toBe('SD');
    expect(
      seriesCardView(makeSeries({ videoQuality: null }), {
        tmdbRatings: false,
        qualityTags: true,
        halfStarBands: false,
      }).quality
    ).toBeNull();
  });
});
