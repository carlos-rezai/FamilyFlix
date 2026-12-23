import { describe, it, expect } from 'vitest';

import type {
  EpisodeWatchState,
  WatchMark,
  WatchState,
  WatchStatus,
} from '@/types';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makeEpisode } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import {
  altersWatchState,
  deriveStatus,
  watchStateOf,
  withWatchMark,
  withWatchState,
} from './watchState';

/**
 * 88, Watched edit, the refactor (issue #834): the rules of a **Watch state**,
 * one home for the server and both detail pages, over a **Movie** and an
 * **Episode** alike.
 *
 * - `deriveStatus(watched, resumePositionSeconds)`, the **Status** the two
 *   stored facts make.
 * - `altersWatchState(state, as)`, whether a **Watch mark** would change it.
 * - `withWatchMark(record, as)`, the record after the mark: watched forgets
 *   the **Resume position**, unwatched keeps it, reset clears it.
 * - `watchStateOf(record)` and `withWatchState(record, state)`, the three
 *   facts read off a record, and set exactly.
 */

const JUNE_1 = '2026-06-01T00:00:00.000Z';

const NOT_STARTED: WatchState = {
  watched: false,
  resumePositionSeconds: 0,
  lastWatchedAt: null,
};
const PART_WATCHED: WatchState = {
  watched: false,
  resumePositionSeconds: 600,
  lastWatchedAt: JUNE_1,
};
const WATCHED: WatchState = {
  watched: true,
  resumePositionSeconds: 0,
  lastWatchedAt: JUNE_1,
};
/** **Watched**, and part-way through again. */
const SECOND_VIEWING: WatchState = {
  watched: true,
  resumePositionSeconds: 300,
  lastWatchedAt: JUNE_1,
};

/** One episode in `state`, titled so a test can see the rest stay. */
const episodeIn = (state: WatchState, status: WatchStatus) => ({
  ...makeEpisode(1, 2, status),
  title: 'The Long Tide',
  ...state,
});

describe('deriveStatus', () => {
  it.each([
    [false, 0, 'unwatched'],
    [false, 1, 'in-progress'],
    [true, 0, 'watched'],
    [true, 300, 'watched'],
  ] as const)('reads watched %s at %i seconds as %s', (watched, at, status) => {
    expect(deriveStatus(watched, at)).toBe(status);
  });
});

describe('altersWatchState', () => {
  it.each<[WatchMark, string, WatchState, boolean]>([
    ['watched', 'one not started', NOT_STARTED, true],
    ['watched', 'one part-watched', PART_WATCHED, true],
    ['watched', 'one Watched', WATCHED, false],
    ['watched', 'a second viewing', SECOND_VIEWING, false],
    ['unwatched', 'one not started', NOT_STARTED, false],
    ['unwatched', 'one part-watched', PART_WATCHED, false],
    ['unwatched', 'one Watched', WATCHED, true],
    ['unwatched', 'a second viewing', SECOND_VIEWING, true],
    ['reset', 'one not started', NOT_STARTED, false],
    ['reset', 'one part-watched', PART_WATCHED, true],
    ['reset', 'one Watched', WATCHED, true],
    ['reset', 'a second viewing', SECOND_VIEWING, true],
  ])('%s over %s: %o is %s', (as, _label, state, alters) => {
    expect(altersWatchState(state, as)).toBe(alters);
  });
});

describe('withWatchMark', () => {
  it('forgets the Resume position when it marks watched', () => {
    const before = episodeIn(PART_WATCHED, 'in-progress');

    expect(withWatchMark(before, 'watched')).toEqual({
      ...before,
      watched: true,
      resumePositionSeconds: 0,
      status: 'watched',
    });
  });

  it('keeps the Resume position when it marks unwatched', () => {
    const before = episodeIn(SECOND_VIEWING, 'watched');

    expect(withWatchMark(before, 'unwatched')).toEqual({
      ...before,
      watched: false,
      status: 'in-progress',
    });
  });

  it('is unwatched, not in progress, with no position to keep', () => {
    const before = episodeIn(WATCHED, 'watched');

    expect(withWatchMark(before, 'unwatched')).toEqual({
      ...before,
      watched: false,
      status: 'unwatched',
    });
  });

  it.each([
    ['one part-watched', PART_WATCHED, 'in-progress'],
    ['one Watched', WATCHED, 'watched'],
    ['a second viewing', SECOND_VIEWING, 'watched'],
  ] as const)(
    'clears the mark and the position on a reset of %s, its stamp kept',
    (_label, state, status) => {
      const before = episodeIn(state, status);

      expect(withWatchMark(before, 'reset')).toEqual({
        ...before,
        watched: false,
        resumePositionSeconds: 0,
        status: 'unwatched',
      });
    }
  );

  it('marks a film by the same rule, and leaves the one given alone', () => {
    const heat = makeMovie({
      title: 'Heat',
      status: 'in-progress',
      ...PART_WATCHED,
    });

    expect(withWatchMark(heat, 'watched')).toEqual({
      ...heat,
      watched: true,
      resumePositionSeconds: 0,
      status: 'watched',
    });
    expect(heat.resumePositionSeconds).toBe(600);
  });
});

describe('watchStateOf', () => {
  it('reads the three facts and nothing else', () => {
    expect(watchStateOf(episodeIn(PART_WATCHED, 'in-progress'))).toEqual(
      PART_WATCHED
    );
  });
});

describe('withWatchState', () => {
  it.each([
    ['not started', NOT_STARTED, 'unwatched'],
    ['part-watched', PART_WATCHED, 'in-progress'],
    ['Watched', WATCHED, 'watched'],
    ['a second viewing, its position kept', SECOND_VIEWING, 'watched'],
  ] as const)(
    'sets %s exactly, the Status following',
    (_label, state, status) => {
      const before = makeEpisode(1, 2, 'in-progress');

      expect(withWatchState(before, state)).toEqual({
        ...before,
        ...state,
        status,
      });
    }
  );

  it('takes the three facts alone from a state that carries more', () => {
    const other: EpisodeWatchState = { id: 'other', ...PART_WATCHED };

    expect(withWatchState(makeEpisode(1, 2), other).id).toBe('s1e2');
  });

  it('undoes a mark with the state read before it', () => {
    const before = episodeIn(PART_WATCHED, 'in-progress');

    expect(
      withWatchState(withWatchMark(before, 'watched'), watchStateOf(before))
    ).toEqual(before);
  });
});
