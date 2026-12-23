// @vitest-environment node
//
// Series watch — the movie's watch rules over episodes, through
// `LibraryStorage` over a real `:memory:` database: the resume write, the
// watched toggle on one episode, and the same toggle over a season and a
// whole series. Read back
// through `listEpisodes`.

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { EpisodeWatchState, WatchMark } from '@/types';
import type { LibraryStorage } from '../..';
import { freshStorage } from '../../../test-support/freshStorage/freshStorage';

afterEach(() => {
  vi.useRealTimers();
});

/** Harbor & Vine: two episodes in season 1, two in season 2. */
function seedHarbor(storage: LibraryStorage) {
  const series = storage.addSeries({ title: 'Harbor & Vine' });
  for (const [season, number] of [
    [1, 1],
    [1, 2],
    [2, 1],
    [2, 2],
  ]) {
    storage.addEpisode(series.id, {
      season,
      number,
      videoPath: `harbor-vine/season-0${season}/e${number}.mp4`,
    });
  }
  return { seriesId: series.id, episodes: storage.listEpisodes(series.id) };
}

/** Run `write` with the clock stopped at `at`. */
function at(instant: string, write: () => void): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(instant));
  write();
  vi.useRealTimers();
}

const byId = (storage: LibraryStorage, seriesId: string, id: string) =>
  storage.listEpisodes(seriesId).find((episode) => episode.id === id);

describe('series watch: setEpisodeResumePosition', () => {
  it('stores the position and stamps the time', () => {
    const storage = freshStorage();
    const { seriesId, episodes } = seedHarbor(storage);

    at('2026-06-01T00:00:00.000Z', () =>
      storage.setEpisodeResumePosition(episodes[0].id, 600)
    );

    expect(byId(storage, seriesId, episodes[0].id)).toMatchObject({
      resumePositionSeconds: 600,
      lastWatchedAt: '2026-06-01T00:00:00.000Z',
      status: 'in-progress',
    });
  });
});

describe('series watch: setEpisodeWatched', () => {
  it('watched zeroes the resume position and stamps the time', () => {
    const storage = freshStorage();
    const { seriesId, episodes } = seedHarbor(storage);
    at('2026-06-01T00:00:00.000Z', () =>
      storage.setEpisodeResumePosition(episodes[0].id, 600)
    );

    let answer = false;
    at('2026-06-02T00:00:00.000Z', () => {
      answer = storage.setEpisodeWatched(episodes[0].id, true);
    });

    expect(answer).toBe(true);
    expect(byId(storage, seriesId, episodes[0].id)).toMatchObject({
      watched: true,
      resumePositionSeconds: 0,
      lastWatchedAt: '2026-06-02T00:00:00.000Z',
    });
  });

  it('unwatched keeps the position and the stamp', () => {
    const storage = freshStorage();
    const { seriesId, episodes } = seedHarbor(storage);
    at('2026-06-01T00:00:00.000Z', () => {
      storage.setEpisodeWatched(episodes[0].id, true);
      storage.setEpisodeResumePosition(episodes[0].id, 300);
    });

    at('2026-06-05T00:00:00.000Z', () => {
      storage.setEpisodeWatched(episodes[0].id, false);
    });

    expect(byId(storage, seriesId, episodes[0].id)).toMatchObject({
      watched: false,
      resumePositionSeconds: 300,
      lastWatchedAt: '2026-06-01T00:00:00.000Z',
    });
  });

  it('touches only the episode asked for', () => {
    const storage = freshStorage();
    const { episodes } = seedHarbor(storage);

    storage.setEpisodeWatched(episodes[0].id, true);

    expect(statuses(storage, episodes[0].seriesId).slice(1)).toEqual([
      'unwatched',
      'unwatched',
      'unwatched',
    ]);
  });

  it('refuses an id it does not hold, a movie’s among them', () => {
    const storage = freshStorage();
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });

    expect(storage.setEpisodeWatched('no-such-episode', true)).toBe(false);
    expect(storage.setEpisodeWatched(movie.id, true)).toBe(false);
    expect(storage.getMovie(movie.id)?.watched).toBe(false);
  });
});

describe('series watch: setSeasonWatched', () => {
  it('marks every episode of the season, and touches no other season', () => {
    const storage = freshStorage();
    const { seriesId } = seedHarbor(storage);

    expect(storage.setSeasonWatched(seriesId, 2, true)).toBe(true);

    expect(statuses(storage, seriesId)).toEqual([
      'unwatched',
      'unwatched',
      'watched',
      'watched',
    ]);
  });

  it('watched zeroes every resume position in the season and stamps it', () => {
    const storage = freshStorage();
    const { seriesId, episodes } = seedHarbor(storage);
    storage.setEpisodeResumePosition(episodes[0].id, 600);

    at('2026-06-02T00:00:00.000Z', () => {
      storage.setSeasonWatched(seriesId, 1, true);
    });

    for (const episode of storage.listEpisodes(seriesId).slice(0, 2)) {
      expect(episode).toMatchObject({
        resumePositionSeconds: 0,
        lastWatchedAt: '2026-06-02T00:00:00.000Z',
      });
    }
  });

  it('unwatched clears watched and keeps each resume position', () => {
    const storage = freshStorage();
    const { seriesId, episodes } = seedHarbor(storage);
    storage.setSeasonWatched(seriesId, 1, true);
    storage.setEpisodeResumePosition(episodes[1].id, 120);

    storage.setSeasonWatched(seriesId, 1, false);

    const [first, second] = storage.listEpisodes(seriesId);
    expect(first.watched).toBe(false);
    expect(second).toMatchObject({
      watched: false,
      resumePositionSeconds: 120,
    });
  });

  it('refuses a season the series does not have, an unknown series, and a movie’s id', () => {
    const storage = freshStorage();
    const { seriesId } = seedHarbor(storage);
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });

    expect(storage.setSeasonWatched(seriesId, 3, true)).toBe(false);
    expect(storage.setSeasonWatched('no-such-series', 1, true)).toBe(false);
    expect(storage.setSeasonWatched(movie.id, 1, true)).toBe(false);
  });
});

describe('series watch: setSeriesWatched', () => {
  it('marks every episode of every season', () => {
    const storage = freshStorage();
    const { seriesId } = seedHarbor(storage);

    expect(storage.setSeriesWatched(seriesId, true)).toBe(true);

    expect(statuses(storage, seriesId)).toEqual([
      'watched',
      'watched',
      'watched',
      'watched',
    ]);
  });

  it('watched zeroes every resume position and stamps it', () => {
    const storage = freshStorage();
    const { seriesId, episodes } = seedHarbor(storage);
    storage.setEpisodeResumePosition(episodes[2].id, 600);

    at('2026-06-03T00:00:00.000Z', () => {
      storage.setSeriesWatched(seriesId, true);
    });

    for (const episode of storage.listEpisodes(seriesId)) {
      expect(episode).toMatchObject({
        resumePositionSeconds: 0,
        lastWatchedAt: '2026-06-03T00:00:00.000Z',
      });
    }
  });

  it('unwatched clears watched and keeps each resume position', () => {
    const storage = freshStorage();
    const { seriesId, episodes } = seedHarbor(storage);
    storage.setSeriesWatched(seriesId, true);
    storage.setEpisodeResumePosition(episodes[3].id, 120);

    storage.setSeriesWatched(seriesId, false);

    const listed = storage.listEpisodes(seriesId);
    expect(listed.every((episode) => !episode.watched)).toBe(true);
    expect(listed[3]).toMatchObject({ resumePositionSeconds: 120 });
  });

  it('touches no other series', () => {
    const storage = freshStorage();
    const { seriesId } = seedHarbor(storage);
    const other = seedHarbor(storage);

    storage.setSeriesWatched(seriesId, true);

    expect(statuses(storage, other.seriesId)).toEqual([
      'unwatched',
      'unwatched',
      'unwatched',
      'unwatched',
    ]);
  });

  it('refuses a series with no episodes, an unknown series, and a movie’s id', () => {
    const storage = freshStorage();
    const empty = storage.addSeries({ title: 'Nothing Yet' });
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });

    expect(storage.setSeriesWatched(empty.id, true)).toBe(false);
    expect(storage.setSeriesWatched('no-such-series', true)).toBe(false);
    expect(storage.setSeriesWatched(movie.id, true)).toBe(false);
  });
});

// 87, Continue edit, Phase 4 (issue #818): **Removed from Continue** over a
// series, one column of its own. No model carries the stamp, so it is read
// through the one thing it changes: the Continue row.
describe('series watch: setSeriesContinueRemoved', () => {
  /** Harbor & Vine part-way: S01E01 watched, S01E02 and S02E01 started. */
  function seedStarted(storage: LibraryStorage) {
    const { seriesId, episodes } = seedHarbor(storage);
    at('2026-06-01T00:00:00.000Z', () => {
      storage.setEpisodeWatched(episodes[0].id, true);
      storage.setEpisodeResumePosition(episodes[1].id, 600);
      storage.setEpisodeResumePosition(episodes[2].id, 120);
    });
    return seriesId;
  }

  const inTheRow = (storage: LibraryStorage) =>
    storage.getSeriesHome().continueWatching.map((entry) => entry.series.id);

  it('stamps the series out of the row, and clears it back in', () => {
    const storage = freshStorage();
    const seriesId = seedStarted(storage);
    expect(inTheRow(storage)).toEqual([seriesId]);

    expect(storage.setSeriesContinueRemoved(seriesId, true)).toBe(true);
    expect(inTheRow(storage)).toEqual([]);

    expect(storage.setSeriesContinueRemoved(seriesId, false)).toBe(true);
    expect(inTheRow(storage)).toEqual([seriesId]);
  });

  it('leaves the series and its episodes as they were, stamped and cleared', () => {
    const storage = freshStorage();
    const seriesId = seedStarted(storage);
    const series = storage.getSeries(seriesId);
    const episodes = storage.listEpisodes(seriesId);
    expect(episodes.map((e) => [e.watched, e.resumePositionSeconds])).toEqual([
      [true, 0],
      [false, 600],
      [false, 120],
      [false, 0],
    ]);

    for (const removed of [true, false]) {
      at('2026-06-02T00:00:00.000Z', () => {
        storage.setSeriesContinueRemoved(seriesId, removed);
      });
      // `updatedAt` and every Last watched at among them.
      expect(storage.getSeries(seriesId)).toEqual(series);
      expect(storage.listEpisodes(seriesId)).toEqual(episodes);
    }
  });

  it('stamps only the series it is given', () => {
    const storage = freshStorage();
    const seriesId = seedStarted(storage);
    const other = seedStarted(storage);

    storage.setSeriesContinueRemoved(seriesId, true);

    expect(inTheRow(storage)).toEqual([other]);
  });

  it('holds a series with nothing to continue, and refuses an unknown one and a movie’s id', () => {
    const storage = freshStorage();
    const empty = storage.addSeries({ title: 'Nothing Yet' });
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });

    expect(storage.setSeriesContinueRemoved(empty.id, true)).toBe(true);
    expect(storage.setSeriesContinueRemoved('no-such-series', true)).toBe(
      false
    );
    expect(storage.setSeriesContinueRemoved(movie.id, true)).toBe(false);
    expect(storage.setSeriesContinueRemoved(movie.id, false)).toBe(false);
  });
});

/** Every episode's derived status, in season, then episode order. */
function statuses(storage: LibraryStorage, seriesId: string) {
  return storage.listEpisodes(seriesId).map((episode) => episode.status);
}

// 88, Watched edit, Phase 3 (issue #825): a **Watch mark** over the episodes a
// press names, answered with the changed ones' earlier **Watch states**.
describe('series watch: markEpisodes', () => {
  const JUNE_1 = '2026-06-01T00:00:00.000Z';
  const JUNE_9 = '2026-06-09T00:00:00.000Z';

  /** One episode's stored **Watch state**, as the mark answers it. */
  function stateOf(
    storage: LibraryStorage,
    seriesId: string,
    id: string
  ): EpisodeWatchState {
    const episode = byId(storage, seriesId, id);
    if (episode === undefined) throw new Error(`no episode ${id}`);
    const { watched, resumePositionSeconds, lastWatchedAt } = episode;
    return { id, watched, resumePositionSeconds, lastWatchedAt };
  }

  /**
   * Harbor & Vine, all of it touched on June 1: S01E01 watched, S01E02 in
   * progress, S02E01 watched with a position kept, S02E02 never started.
   */
  function seedMixed(storage: LibraryStorage) {
    const { seriesId, episodes } = seedHarbor(storage);
    const ids = episodes.map((episode) => episode.id);
    at(JUNE_1, () => {
      storage.setEpisodeWatched(ids[0], true);
      storage.setEpisodeResumePosition(ids[1], 600);
      storage.setEpisodeWatched(ids[2], true);
      storage.setEpisodeResumePosition(ids[2], 300);
    });
    const states = () => ids.map((id) => stateOf(storage, seriesId, id));
    return { seriesId, ids, states };
  }

  /** The mark made on June 9, and what it answered. */
  function markOn9th(
    storage: LibraryStorage,
    seriesId: string,
    ids: string[],
    as: WatchMark
  ): EpisodeWatchState[] | null {
    let before: EpisodeWatchState[] | null = null;
    at(JUNE_9, () => {
      before = storage.markEpisodes(seriesId, ids, as);
    });
    return before;
  }

  it('watched sets the flag, clears the position and stamps, on those not watched', () => {
    const storage = freshStorage();
    const { seriesId, ids, states } = seedMixed(storage);
    const old = states();

    const before = markOn9th(storage, seriesId, ids, 'watched');

    const marked = {
      watched: true,
      resumePositionSeconds: 0,
      lastWatchedAt: JUNE_9,
    };
    expect(before).toEqual([old[1], old[3]]);
    // Those already watched keep even their stamp and their position.
    expect(states()).toEqual([
      old[0],
      { id: ids[1], ...marked },
      old[2],
      { id: ids[3], ...marked },
    ]);
  });

  it('unwatched clears the flag alone, on the watched ones, and stamps nothing', () => {
    const storage = freshStorage();
    const { seriesId, ids, states } = seedMixed(storage);
    const old = states();

    const before = markOn9th(storage, seriesId, ids, 'unwatched');

    expect(before).toEqual([old[0], old[2]]);
    expect(states()).toEqual([
      { ...old[0], watched: false },
      old[1],
      { ...old[2], watched: false },
      old[3],
    ]);
  });

  it('reset clears the flag and the position, on any with either, and stamps nothing', () => {
    const storage = freshStorage();
    const { seriesId, ids, states } = seedMixed(storage);
    const old = states();

    const before = markOn9th(storage, seriesId, ids, 'reset');

    const cleared = { watched: false, resumePositionSeconds: 0 };
    expect(before).toEqual([old[0], old[1], old[2]]);
    expect(states()).toEqual([
      { ...old[0], ...cleared },
      { ...old[1], ...cleared },
      { ...old[2], ...cleared },
      old[3],
    ]);
  });

  it('touches only the episodes it is given', () => {
    const storage = freshStorage();
    const { seriesId, ids, states } = seedMixed(storage);
    const old = states();

    markOn9th(storage, seriesId, [ids[1]], 'reset');

    expect(states()).toEqual([
      old[0],
      { ...old[1], resumePositionSeconds: 0 },
      old[2],
      old[3],
    ]);
  });

  it('answers an empty list when every episode already is as asked', () => {
    const storage = freshStorage();
    const { seriesId, ids, states } = seedMixed(storage);
    const old = states();

    expect(markOn9th(storage, seriesId, [ids[0]], 'watched')).toEqual([]);
    expect(states()).toEqual(old);
  });

  it('counts an id named twice once', () => {
    const storage = freshStorage();
    const { seriesId, ids, states } = seedMixed(storage);
    const old = states();

    expect(markOn9th(storage, seriesId, [ids[1], ids[1]], 'watched')).toEqual([
      old[1],
    ]);
  });

  it('answers null and writes nothing when the series does not hold every id', () => {
    const storage = freshStorage();
    const { seriesId, ids, states } = seedMixed(storage);
    const other = seedMixed(storage);
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });
    const old = states();
    const otherOld = other.states();

    // The foreign id last, so an episode of the show is there to be written.
    for (const foreign of ['no-such-episode', other.ids[1], movie.id]) {
      expect(
        markOn9th(storage, seriesId, [ids[1], foreign], 'watched')
      ).toBeNull();
    }

    expect(states()).toEqual(old);
    expect(other.states()).toEqual(otherOld);
  });

  it('answers null for an unknown series and for a movie’s id', () => {
    const storage = freshStorage();
    const { ids, states } = seedMixed(storage);
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });
    const old = states();

    expect(markOn9th(storage, 'no-such-series', [ids[1]], 'watched')).toBe(
      null
    );
    expect(markOn9th(storage, movie.id, [ids[1]], 'watched')).toBeNull();
    expect(states()).toEqual(old);
  });
});

// 88, Watched edit, Phase 3 (issue #826): what an _Undo_ writes. Each named
// episode's **Watch state** is set exactly as given, its stamp included.
describe('series watch: restoreEpisodes', () => {
  const JUNE_1 = '2026-06-01T00:00:00.000Z';
  const JUNE_9 = '2026-06-09T00:00:00.000Z';

  /** Every episode's stored **Watch state**, in episode order. */
  const statesOf = (
    storage: LibraryStorage,
    seriesId: string
  ): EpisodeWatchState[] =>
    storage
      .listEpisodes(seriesId)
      .map(({ id, watched, resumePositionSeconds, lastWatchedAt }) => ({
        id,
        watched,
        resumePositionSeconds,
        lastWatchedAt,
      }));

  /** Harbor & Vine with S01E01 watched and S01E02 in progress, on June 1. */
  function seedTouched(storage: LibraryStorage) {
    const { seriesId, episodes } = seedHarbor(storage);
    const ids = episodes.map((episode) => episode.id);
    at(JUNE_1, () => {
      storage.setEpisodeWatched(ids[0], true);
      storage.setEpisodeResumePosition(ids[1], 600);
    });
    return { seriesId, ids };
  }

  it('puts back what a mark answered: the flag, the position and the stamp', () => {
    const storage = freshStorage();
    const { seriesId, ids } = seedTouched(storage);
    const old = statesOf(storage, seriesId);
    let before: EpisodeWatchState[] | null = null;
    at(JUNE_9, () => {
      before = storage.markEpisodes(seriesId, ids, 'watched');
    });
    expect(statesOf(storage, seriesId)).not.toEqual(old);

    expect(storage.restoreEpisodes(seriesId, before ?? [])).toBe(true);

    expect(statesOf(storage, seriesId)).toEqual(old);
  });

  it('sets each state exactly as given, and no other episode', () => {
    const storage = freshStorage();
    const { seriesId, ids } = seedTouched(storage);
    const old = statesOf(storage, seriesId);
    // A position kept under the flag, and a stamp cleared: neither is derived.
    const given: EpisodeWatchState[] = [
      {
        id: ids[1],
        watched: false,
        resumePositionSeconds: 0,
        lastWatchedAt: null,
      },
      {
        id: ids[2],
        watched: true,
        resumePositionSeconds: 300,
        lastWatchedAt: JUNE_9,
      },
    ];

    expect(storage.restoreEpisodes(seriesId, given)).toBe(true);

    expect(statesOf(storage, seriesId)).toEqual([old[0], ...given, old[3]]);
  });

  it('answers false and writes nothing when the series does not hold every id', () => {
    const storage = freshStorage();
    const { seriesId, ids } = seedTouched(storage);
    const other = seedTouched(storage);
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });
    const old = statesOf(storage, seriesId);
    const otherOld = statesOf(storage, other.seriesId);
    const cleared = {
      watched: false,
      resumePositionSeconds: 0,
      lastWatchedAt: null,
    };

    // The foreign id last, so an episode of the show is there to be written.
    for (const foreign of ['no-such-episode', other.ids[1], movie.id]) {
      expect(
        storage.restoreEpisodes(seriesId, [
          { id: ids[0], ...cleared },
          { id: foreign, ...cleared },
        ])
      ).toBe(false);
    }

    expect(statesOf(storage, seriesId)).toEqual(old);
    expect(statesOf(storage, other.seriesId)).toEqual(otherOld);
  });

  it('answers false for an unknown series and for a movie’s id', () => {
    const storage = freshStorage();
    const { seriesId } = seedTouched(storage);
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });
    const old = statesOf(storage, seriesId);
    const given = [{ ...old[0], watched: false }];

    expect(storage.restoreEpisodes('no-such-series', given)).toBe(false);
    expect(storage.restoreEpisodes(movie.id, given)).toBe(false);
    expect(statesOf(storage, seriesId)).toEqual(old);
  });
});
