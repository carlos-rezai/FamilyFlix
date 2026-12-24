import { describe, it, expect } from 'vitest';

import type { PlaylistItem, PlaylistItemRef } from '@/types';
import { gradientFromId, playlistItemKey } from '@/utils';
import { playlistItemRow } from './playlistItemRow';

/**
 * 89, Playlists, the refactor (issue #860): a **Playlist item** as its row
 * draws it, and the page the row opens. A fact not known is left out.
 */

const MOVIE: PlaylistItemRef = { kind: 'movie', movieId: 'heat' };
const SERIES: PlaylistItemRef = { kind: 'series', seriesId: 'harbor' };
const SEASON: PlaylistItemRef = {
  kind: 'season',
  seriesId: 'harbor',
  season: 2,
};

/** An item of which only its title is known, but for `facts`. */
const item = (
  ref: PlaylistItemRef,
  facts: Partial<PlaylistItem> = {}
): PlaylistItem => ({
  key: playlistItemKey(ref),
  ref,
  title: 'A title',
  year: null,
  seasonCount: null,
  episodeCount: null,
  runtimeMinutes: null,
  art: { titleId: 't1', posterPath: null, backdropPath: null },
  ...facts,
});

describe('playlistItemRow', () => {
  it('draws a row by its place, its title and its art', () => {
    const art = {
      titleId: 'heat',
      posterPath: 'heat/poster.jpg',
      backdropPath: 'heat/backdrop.jpg',
    };

    expect(
      playlistItemRow(item(MOVIE, { title: 'Heat', art }), 2, null).row
    ).toEqual({
      position: 3,
      title: 'Heat',
      sub: '',
      tag: 'Movie',
      currentLabel: null,
      backdropUrl: '/api/images/heat/backdrop.jpg',
      ...gradientFromId('heat'),
    });
  });

  it.each<[string, PlaylistItemRef, Partial<PlaylistItem>, string]>([
    ['a movie', MOVIE, { year: 1995, runtimeMinutes: 170 }, '1995 · 2h 50m'],
    ['a movie of no year', MOVIE, { runtimeMinutes: 170 }, '2h 50m'],
    ['a movie of no length', MOVIE, { year: 1995 }, '1995'],
    [
      'a series',
      SERIES,
      { year: 2019, seasonCount: 2, episodeCount: 16, runtimeMinutes: 720 },
      '2 seasons · 16 episodes · 12h',
    ],
    [
      'a series of one of each, no length',
      SERIES,
      { seasonCount: 1, episodeCount: 1 },
      '1 season · 1 episode',
    ],
    [
      'a season',
      SEASON,
      { year: 2019, episodeCount: 8, runtimeMinutes: 380 },
      '8 episodes · 6h 20m',
    ],
  ])('says what is known of %s', (_label, ref, facts, sub) => {
    expect(playlistItemRow(item(ref, facts), 0, null).row.sub).toBe(sub);
  });

  it.each<[PlaylistItemRef, string, string]>([
    [MOVIE, 'Movie', '/movie/heat'],
    [SERIES, 'Series', '/series/harbor'],
    [SEASON, 'Season 2', '/series/harbor/season/2'],
  ])('tags %j %s, and opens %s', (ref, tag, path) => {
    const drawn = playlistItemRow(item(ref), 0, null);

    expect(drawn.row.tag).toBe(tag);
    expect(drawn.path).toBe(path);
  });

  it('carries the line of the row the playlist is on', () => {
    expect(playlistItemRow(item(MOVIE), 0, 'Up next').row.currentLabel).toBe(
      'Up next'
    );
  });
});
