import { describe, expect, it } from 'vitest';

import type { Episode, WatchStatus } from '@/types';
import { nextEpisodeOf } from './nextEpisodeOf';

/**
 * 22, Series (TV), Phase 2: the series page (issue #191).
 *
 * The **Next episode**, what _Resume_ / _Play_ on the series page and the
 * season page plays: over an episode list already in season, then episode
 * order, the first part-watched episode, else the first unwatched, else the
 * first. One rule for both build targets (issue #834): the server answers it
 * on the read, for a series and for each season, and a mark redraws with it.
 * An empty list has no next episode.
 */

/** One episode in the state the family left it — `status` derived the movie's way. */
function episode(
  season: number,
  number: number,
  state: WatchStatus = 'unwatched'
): Episode {
  return {
    id: `s${season}e${number}`,
    seriesId: 'harbor',
    season,
    number,
    title: null,
    airDate: null,
    runtimeMinutes: null,
    videoQuality: null,
    watched: state === 'watched',
    resumePositionSeconds: state === 'in-progress' ? 600 : 0,
    status: state,
    videoPath: `harbor-2021/season-0${season}/e${number}.mp4`,
    videoFolderId: null,
    stillPath: null,
    sourceFile: null,
    subtitles: [],
    lastWatchedAt: state === 'unwatched' ? null : '2026-09-20T20:00:00.000Z',
  };
}

describe('nextEpisodeOf', () => {
  it('answers the first part-watched episode', () => {
    const next = nextEpisodeOf([
      episode(1, 1, 'watched'),
      episode(1, 2, 'in-progress'),
      episode(1, 3),
    ]);

    expect(next?.id).toBe('s1e2');
  });

  it('prefers a part-watched episode to an unwatched one before it', () => {
    // Skipped ahead and stopped half-way: the family is in the middle of E03,
    // so that is what Resume means — not the E01 nobody opened.
    const next = nextEpisodeOf([
      episode(1, 1),
      episode(1, 2),
      episode(1, 3, 'in-progress'),
    ]);

    expect(next?.id).toBe('s1e3');
  });

  it('answers the first part-watched of several', () => {
    const next = nextEpisodeOf([
      episode(1, 1, 'in-progress'),
      episode(1, 2, 'in-progress'),
    ]);

    expect(next?.id).toBe('s1e1');
  });

  it('answers the first unwatched episode when none is part-watched', () => {
    const next = nextEpisodeOf([
      episode(1, 1, 'watched'),
      episode(1, 2, 'watched'),
      episode(1, 3),
      episode(1, 4),
    ]);

    expect(next?.id).toBe('s1e3');
  });

  it('answers the first episode when every episode is watched', () => {
    const next = nextEpisodeOf([
      episode(1, 1, 'watched'),
      episode(1, 2, 'watched'),
    ]);

    expect(next?.id).toBe('s1e1');
  });

  it('answers the first episode of a show nobody has started', () => {
    const next = nextEpisodeOf([episode(1, 1), episode(1, 2)]);

    expect(next?.id).toBe('s1e1');
  });

  it('crosses into the next season once one is finished', () => {
    const next = nextEpisodeOf([
      episode(1, 1, 'watched'),
      episode(1, 2, 'watched'),
      episode(2, 1),
      episode(2, 2),
    ]);

    expect(next?.id).toBe('s2e1');
  });

  it('finds a part-watched episode in a later season over an unwatched one in an earlier', () => {
    const next = nextEpisodeOf([
      episode(1, 1, 'watched'),
      episode(1, 2),
      episode(2, 1, 'watched'),
      episode(2, 2, 'in-progress'),
    ]);

    expect(next?.id).toBe('s2e2');
  });

  it('answers the first episode of the first season when the whole show is watched', () => {
    const next = nextEpisodeOf([
      episode(1, 1, 'watched'),
      episode(2, 1, 'watched'),
      episode(2, 2, 'watched'),
    ]);

    expect(next?.id).toBe('s1e1');
  });

  it('answers the episode itself, not a copy of part of it', () => {
    const list = [episode(1, 1, 'watched'), episode(1, 2)];

    expect(nextEpisodeOf(list)).toEqual(list[1]);
  });

  it('answers null for an empty list', () => {
    expect(nextEpisodeOf([])).toBeNull();
  });
});

describe('nextEpisodeOf: specials last (Season 0, issue #588)', () => {
  it('offers S01E03 for the ticket’s show: S01E01 and S01E02 watched, one special', () => {
    const next = nextEpisodeOf([
      episode(0, 1),
      episode(1, 1, 'watched'),
      episode(1, 2, 'watched'),
      episode(1, 3),
    ]);

    expect(next?.id).toBe('s1e3');
  });

  it('offers a part-watched special', () => {
    const next = nextEpisodeOf([
      episode(0, 1, 'in-progress'),
      episode(1, 1, 'watched'),
      episode(1, 2),
    ]);

    expect(next?.id).toBe('s0e1');
  });

  it('offers the first regular episode once every regular episode is watched', () => {
    const next = nextEpisodeOf([
      episode(0, 1),
      episode(1, 1, 'watched'),
      episode(1, 2, 'watched'),
    ]);

    expect(next?.id).toBe('s1e1');
  });

  it('offers the first regular episode once the whole show, specials too, is watched', () => {
    const next = nextEpisodeOf([
      episode(0, 1, 'watched'),
      episode(1, 1, 'watched'),
      episode(2, 1, 'watched'),
    ]);

    expect(next?.id).toBe('s1e1');
  });

  it('keeps today’s rule over a specials-only list: the first unwatched', () => {
    const next = nextEpisodeOf([
      episode(0, 1, 'watched'),
      episode(0, 2),
      episode(0, 3),
    ]);

    expect(next?.id).toBe('s0e2');
  });

  it('keeps today’s rule over a specials-only list: the first, all watched', () => {
    const next = nextEpisodeOf([
      episode(0, 1, 'watched'),
      episode(0, 2, 'watched'),
    ]);

    expect(next?.id).toBe('s0e1');
  });
});
