// @vitest-environment node
//
// 89, Playlists, Phase 5 (issue #842): the **Playlist queue**, film by film
// and episode by episode, worked out of the items and each show's episodes.
// Each title comes with its own episodes in series order, Season 0 first, as
// every other read lists them; the queue puts a whole series' specials last.

import { describe, expect, it } from 'vitest';

import type { PlaylistItem, PlaylistItemRef } from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';
import {
  playlistQueue,
  type QueueEpisode,
  type QueueTitle,
} from './playlistQueue';

function item(
  ref: PlaylistItemRef,
  overrides: Partial<PlaylistItem> = {}
): PlaylistItem {
  const titleId = ref.kind === 'movie' ? ref.movieId : ref.seriesId;
  return {
    key: playlistItemKey(ref),
    ref,
    title: titleId,
    year: null,
    seasonCount: null,
    episodeCount: null,
    runtimeMinutes: null,
    art: { titleId, posterPath: null, backdropPath: null },
    ...overrides,
  };
}

function episode(
  season: number,
  number: number,
  overrides: Partial<QueueEpisode> = {}
): QueueEpisode {
  return {
    id: `s${season}e${number}`,
    season,
    number,
    title: null,
    stillPath: null,
    resumePositionSeconds: 0,
    runtimeMinutes: null,
    ...overrides,
  };
}

const film = (movieId: string): QueueTitle => ({
  item: item({ kind: 'movie', movieId }),
  resumePositionSeconds: 0,
  episodes: [],
});

const show = (
  ref: PlaylistItemRef,
  episodes: QueueEpisode[],
  overrides: Partial<PlaylistItem> = {}
): QueueTitle => ({
  item: item(ref, overrides),
  resumePositionSeconds: 0,
  episodes,
});

const HARBOR: PlaylistItemRef = { kind: 'series', seriesId: 'harbor' };
const season = (n: number): PlaylistItemRef => ({
  kind: 'season',
  seriesId: 'harbor',
  season: n,
});

/** Each entry as its item and what it plays. */
const order = (titles: QueueTitle[]) =>
  playlistQueue(titles).map(({ itemKey, playable }) => [itemKey, playable.id]);

describe('playlistQueue', () => {
  it('is empty for a playlist of nothing', () => {
    expect(playlistQueue([])).toEqual([]);
  });

  it('plays a movie, a season and a series in the playlist’s order', () => {
    expect(
      order([
        show(season(2), [episode(2, 1), episode(2, 2)]),
        film('heat'),
        show({ kind: 'series', seriesId: 'tide' }, [
          episode(1, 1, { id: 't1' }),
          episode(1, 2, { id: 't2' }),
          episode(2, 1, { id: 't3' }),
        ]),
        film('ronin'),
      ])
    ).toEqual([
      ['season:harbor:2', 's2e1'],
      ['season:harbor:2', 's2e2'],
      ['movie:heat', 'heat'],
      ['series:tide', 't1'],
      ['series:tide', 't2'],
      ['series:tide', 't3'],
      ['movie:ronin', 'ronin'],
    ]);
  });

  it('says what a movie’s entry is, from its item', () => {
    const art = {
      titleId: 'heat',
      posterPath: 'heat/poster.jpg',
      backdropPath: 'heat/backdrop.jpg',
    };

    expect(
      playlistQueue([
        {
          item: item(
            { kind: 'movie', movieId: 'heat' },
            { title: 'Heat', year: 1995, runtimeMinutes: 170, art }
          ),
          resumePositionSeconds: 1800,
          episodes: [],
        },
      ])
    ).toEqual([
      {
        itemKey: 'movie:heat',
        playable: { kind: 'movie', id: 'heat' },
        title: 'Heat',
        episode: null,
        resumePositionSeconds: 1800,
        runtimeMinutes: 170,
        art,
      },
    ]);
  });

  it('says what an episode’s entry is: its own place and length, its series’ title', () => {
    const art = {
      titleId: 'harbor',
      posterPath: 'harbor/s02.jpg',
      backdropPath: 'harbor/backdrop.jpg',
    };

    expect(
      playlistQueue([
        show(
          season(2),
          [
            episode(2, 4, {
              title: 'The Auction',
              stillPath: 'harbor/s02e04.jpg',
              resumePositionSeconds: 660,
              runtimeMinutes: 44,
            }),
          ],
          { title: 'Harbor & Vine', runtimeMinutes: 384, art }
        ),
      ])
    ).toEqual([
      {
        itemKey: 'season:harbor:2',
        playable: { kind: 'episode', id: 's2e4' },
        title: 'Harbor & Vine',
        episode: {
          id: 's2e4',
          season: 2,
          number: 4,
          title: 'The Auction',
          stillPath: 'harbor/s02e04.jpg',
        },
        resumePositionSeconds: 660,
        runtimeMinutes: 44,
        art,
      },
    ]);
  });

  it('plays a series’ specials after its last season, in their own order', () => {
    expect(
      order([
        show(HARBOR, [
          episode(0, 1),
          episode(0, 2),
          episode(1, 1),
          episode(2, 1),
        ]),
        film('heat'),
      ])
    ).toEqual([
      ['series:harbor', 's1e1'],
      ['series:harbor', 's2e1'],
      ['series:harbor', 's0e1'],
      ['series:harbor', 's0e2'],
      ['movie:heat', 'heat'],
    ]);
  });

  it('plays the specials alone when they are the season, or all there is', () => {
    const specials = [episode(0, 1), episode(0, 2)];

    expect(order([show(season(0), specials), show(HARBOR, specials)])).toEqual([
      ['season:harbor:0', 's0e1'],
      ['season:harbor:0', 's0e2'],
      ['series:harbor', 's0e1'],
      ['series:harbor', 's0e2'],
    ]);
  });

  it('plays an episode twice when its series and its season are both in', () => {
    expect(
      order([
        show(HARBOR, [episode(1, 1), episode(2, 1)]),
        show(season(1), [episode(1, 1)]),
      ])
    ).toEqual([
      ['series:harbor', 's1e1'],
      ['series:harbor', 's2e1'],
      ['season:harbor:1', 's1e1'],
    ]);
  });

  it('steps past a series or a season with no episodes', () => {
    expect(
      order([show(HARBOR, []), film('heat'), show(season(1), [])])
    ).toEqual([['movie:heat', 'heat']]);
  });
});
