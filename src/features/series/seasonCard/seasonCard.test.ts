import { describe, it, expect } from 'vitest';

import type {
  Episode,
  SeasonSummary,
  Series,
  SeriesDetail,
  WatchStatus,
} from '@/types';
import { gradientFromId } from '@/utils';
import { seasonView } from '../seasonView/seasonView';
import { seriesView } from '../seriesView/seriesView';
import { seasonCard } from './seasonCard';

/**
 * 88 (Watched edit), Phase 5 (issue #830): the one model a **Season card** is
 * drawn from, `seasonCard(season, seriesId)`. The **Series page**'s grid and
 * the **Season page**'s _Other seasons_ both call it, so one season reads the
 * same on either page.
 */

const SERIES: Series = {
  id: 'harbor',
  tmdbId: null,
  title: 'Harbor & Vine',
  year: 2019,
  endYear: 2023,
  synopsis: null,
  creator: null,
  cast: [],
  rating: null,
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
};

function makeEpisode(
  season: number,
  number: number,
  status: WatchStatus
): Episode {
  return {
    id: `s${season}e${number}`,
    seriesId: 'harbor',
    season,
    number,
    title: null,
    airDate: null,
    runtimeMinutes: 44,
    videoQuality: null,
    watched: status === 'watched',
    resumePositionSeconds: status === 'in-progress' ? 660 : 0,
    status,
    videoPath: `harbor-2019/season-0${season}/e${number}.mp4`,
    videoFolderId: null,
    stillPath: null,
    sourceFile: null,
    subtitles: [],
    lastWatchedAt: null,
  };
}

function makeSeason(
  number: number,
  statuses: WatchStatus[],
  posterPath: string | null = null
): SeasonSummary {
  const episodes = statuses.map((status, index) =>
    makeEpisode(number, index + 1, status)
  );
  return { number, episodes, next: episodes[0] ?? null, posterPath };
}

describe('seasonCard', () => {
  it('carries the season’s number, its poster and the series’ gradient', () => {
    const season = makeSeason(2, ['unwatched'], 'harbor-2019/S02-poster.jpg');

    expect(seasonCard(season, 'harbor')).toEqual({
      number: 2,
      episodeCount: 1,
      watchedCount: 0,
      posterUrl: '/api/images/harbor-2019/S02-poster.jpg',
      ...gradientFromId('harbor'),
    });
  });

  it('answers a null poster for a season without one', () => {
    expect(
      seasonCard(makeSeason(1, ['unwatched']), 'harbor').posterUrl
    ).toBeNull();
  });

  it('counts whole episodes watched, never a part-watched one', () => {
    const card = seasonCard(
      makeSeason(1, ['watched', 'watched', 'in-progress', 'unwatched']),
      'harbor'
    );

    expect(card.episodeCount).toBe(4);
    expect(card.watchedCount).toBe(2);
  });

  it('is the card both pages draw for the same season', () => {
    const season = makeSeason(
      1,
      ['watched', 'unwatched'],
      'harbor-2019/S01-poster.jpg'
    );
    const detail: SeriesDetail = {
      series: SERIES,
      seasons: [season, makeSeason(2, ['unwatched'])],
      next: null,
    };
    const card = seasonCard(season, 'harbor');

    expect(seriesView(detail, false).seasons[0]).toEqual(card);
    expect(seasonView(detail, 2)?.otherSeasons).toEqual([card]);
  });
});
