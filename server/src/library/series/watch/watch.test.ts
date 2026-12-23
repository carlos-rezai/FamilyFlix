// @vitest-environment node
//
// Series watch — the movie's watch rules over episodes, through
// `LibraryStorage` over a real `:memory:` database: the resume write, the
// watched toggle on one episode, and the same toggle over a season and a
// whole series. Read back
// through `listEpisodes`.

import { afterEach, describe, expect, it, vi } from 'vitest';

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
