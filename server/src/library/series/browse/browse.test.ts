// @vitest-environment node
//
// Series browse — the Series tab's reads, through `LibraryStorage` over a real
// `:memory:` database: `getSeriesHome` (the grid in its sort, the episode
// total, the Continue row) and `listSeriesGenres` (the Genre dropdown, counted
// in series). The storage half of what `routes.series.test.ts` asserted; the
// router suite keeps the parsing, the 400s and the payload's shape.

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LibraryStorage } from '../..';
import { freshStorage } from '../../../test-support/freshStorage/freshStorage';

afterEach(() => {
  vi.useRealTimers();
});

/** A series added at a fixed instant with `episodes` episodes in season 1. */
function addSeriesAt(
  storage: LibraryStorage,
  at: string,
  input: Parameters<LibraryStorage['addSeries']>[0],
  episodes = 1
) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(at));
  const series = storage.addSeries(input);
  vi.useRealTimers();
  const slug = input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  for (let number = 1; number <= episodes; number += 1) {
    storage.addEpisode(series.id, {
      season: 1,
      number,
      videoPath: `${slug}/season-01/e${number}.mp4`,
    });
  }
  return series;
}

/** A series with `episodes` episodes in season 1, added now. */
function seedSeries(storage: LibraryStorage, title: string, episodes: number) {
  return addSeriesAt(storage, new Date().toISOString(), { title }, episodes);
}

/** Three series told apart by every key a sort or filter reads. */
function seedShelf(storage: LibraryStorage) {
  const alder = addSeriesAt(
    storage,
    '2026-01-02T00:00:00.000Z',
    { title: 'Alder Street', year: 2015, rating: 6, genres: ['Comedy'] },
    2
  );
  const harbor = addSeriesAt(
    storage,
    '2026-01-03T00:00:00.000Z',
    { title: 'Harbor & Vine', year: 2019, rating: 9, genres: ['Drama'] },
    3
  );
  const lighthouse = addSeriesAt(
    storage,
    '2026-01-01T00:00:00.000Z',
    {
      title: 'Lighthouse Keepers',
      year: 2022,
      rating: 7,
      genres: ['Drama', 'Family'],
    },
    4
  );
  return { alder, harbor, lighthouse };
}

/** Stamp a resume position at a fixed instant, so the order is told apart. */
function resumeAt(
  storage: LibraryStorage,
  episodeId: string,
  seconds: number,
  at: string
): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(at));
  storage.setEpisodeResumePosition(episodeId, seconds);
  vi.useRealTimers();
}

const titles = (storage: LibraryStorage, query?: LibraryQueryArg) =>
  storage.getSeriesHome(query).series.map((series) => series.title);

type LibraryQueryArg = Parameters<LibraryStorage['getSeriesHome']>[0];

describe('series browse: getSeriesHome', () => {
  it('answers every series, its genres in order on it', () => {
    const storage = freshStorage();
    addSeriesAt(storage, '2026-01-01T00:00:00.000Z', {
      title: 'Harbor & Vine',
      genres: ['Drama', 'Comedy'],
    });

    const [series] = storage.getSeriesHome().series;

    expect(series.title).toBe('Harbor & Vine');
    expect(series.genres.map((genre) => genre.name)).toEqual([
      'Drama',
      'Comedy',
    ]);
  });

  it('answers the episode total across every series', () => {
    const storage = freshStorage();
    seedSeries(storage, 'Harbor & Vine', 3);
    seedSeries(storage, 'Lighthouse Keepers', 2);

    expect(storage.getSeriesHome().episodeCount).toBe(5);
  });

  it('counts no movie as a series', () => {
    const storage = freshStorage();
    storage.addMovie({ title: 'Die Hard', videoPath: 'die-hard/dh.mp4' });

    expect(storage.getSeriesHome()).toEqual({
      series: [],
      episodeCount: 0,
      continueWatching: [],
      continuePlaylists: [],
    });
  });
});

describe('series browse: watched', () => {
  it('answers a series watched when every episode is watched', () => {
    const storage = freshStorage();
    const series = seedSeries(storage, 'Harbor & Vine', 2);
    for (const episode of storage.listEpisodes(series.id)) {
      storage.setEpisodeWatched(episode.id, true);
    }

    expect(storage.getSeriesHome().series[0].watched).toBe(true);
  });

  it('answers a series with one episode left not watched', () => {
    const storage = freshStorage();
    const series = seedSeries(storage, 'Harbor & Vine', 2);
    storage.setEpisodeWatched(storage.listEpisodes(series.id)[0].id, true);

    expect(storage.getSeriesHome().series[0].watched).toBe(false);
  });

  it('answers a series nobody has started not watched', () => {
    const storage = freshStorage();
    seedSeries(storage, 'Harbor & Vine', 2);

    expect(storage.getSeriesHome().series[0].watched).toBe(false);
  });

  it('answers a series with no episodes not watched', () => {
    const storage = freshStorage();
    seedSeries(storage, 'Harbor & Vine', 0);

    expect(storage.getSeriesHome().series[0].watched).toBe(false);
  });
});

describe('series browse: the query', () => {
  it('narrows the series to a title search', () => {
    const storage = freshStorage();
    seedShelf(storage);

    expect(titles(storage, { sort: 'a-z', search: 'harbor' })).toEqual([
      'Harbor & Vine',
    ]);
  });

  it('keeps only the series rated at or above the minimum', () => {
    const storage = freshStorage();
    seedShelf(storage);
    addSeriesAt(storage, '2026-01-04T00:00:00.000Z', {
      title: 'Unrated Show',
    });

    expect(titles(storage, { sort: 'a-z', ratingBand: { from: 7 } })).toEqual([
      'Harbor & Vine',
      'Lighthouse Keepers',
    ]);
  });

  it('orders by recently added when no query is given', () => {
    const storage = freshStorage();
    seedShelf(storage);

    expect(titles(storage)).toEqual([
      'Harbor & Vine',
      'Alder Street',
      'Lighthouse Keepers',
    ]);
  });

  it('orders by title for a-z', () => {
    const storage = freshStorage();
    seedShelf(storage);

    expect(titles(storage, { sort: 'a-z' })).toEqual([
      'Alder Street',
      'Harbor & Vine',
      'Lighthouse Keepers',
    ]);
  });

  it('orders by year, newest first, for year', () => {
    const storage = freshStorage();
    seedShelf(storage);

    expect(titles(storage, { sort: 'year' })).toEqual([
      'Lighthouse Keepers',
      'Harbor & Vine',
      'Alder Street',
    ]);
  });

  it('orders by rating, highest first, for highest-rated', () => {
    const storage = freshStorage();
    seedShelf(storage);

    expect(titles(storage, { sort: 'highest-rated' })).toEqual([
      'Harbor & Vine',
      'Lighthouse Keepers',
      'Alder Street',
    ]);
  });

  it('puts the series not fully watched first for unwatched-first', () => {
    const storage = freshStorage();
    const { alder, harbor } = seedShelf(storage);
    // Alder Street fully watched; Harbor & Vine one episode in — still not
    // fully watched, so it stays ahead of Alder Street.
    for (const episode of storage.listEpisodes(alder.id)) {
      storage.setEpisodeWatched(episode.id, true);
    }
    storage.setEpisodeWatched(storage.listEpisodes(harbor.id)[0].id, true);

    expect(titles(storage, { sort: 'unwatched-first' })).toEqual([
      'Harbor & Vine',
      'Lighthouse Keepers',
      'Alder Street',
    ]);
  });

  it('counts the episodes of the series the query keeps, and no others', () => {
    const storage = freshStorage();
    seedShelf(storage);

    const home = storage.getSeriesHome({
      sort: 'a-z',
      ratingBand: { from: 7 },
    });

    // Harbor & Vine's 3 and Lighthouse Keepers' 4; Alder Street's 2 are out.
    expect(home.series).toHaveLength(2);
    expect(home.episodeCount).toBe(7);
  });

  it('narrows the Continue row by the search', () => {
    const storage = freshStorage();
    const { alder, harbor } = seedShelf(storage);
    storage.setEpisodeResumePosition(storage.listEpisodes(alder.id)[0].id, 60);
    storage.setEpisodeResumePosition(storage.listEpisodes(harbor.id)[0].id, 60);

    const home = storage.getSeriesHome({ sort: 'a-z', search: 'harbor' });

    expect(home.continueWatching.map((entry) => entry.series.title)).toEqual([
      'Harbor & Vine',
    ]);
  });

  it('narrows the Continue row by the Rating band', () => {
    const storage = freshStorage();
    const { alder, harbor, lighthouse } = seedShelf(storage);
    for (const series of [alder, harbor, lighthouse]) {
      storage.setEpisodeResumePosition(
        storage.listEpisodes(series.id)[0].id,
        60
      );
    }

    const home = storage.getSeriesHome({
      sort: 'a-z',
      ratingBand: { from: 8 },
    });

    expect(home.continueWatching.map((entry) => entry.series.title)).toEqual([
      'Harbor & Vine',
    ]);
  });
});

describe('series browse: the Continue row', () => {
  /** Harbor & Vine: three episodes in season 1, two in season 2. */
  function seedTwoSeasons(storage: LibraryStorage) {
    const series = storage.addSeries({ title: 'Harbor & Vine', year: 2019 });
    for (const [season, number] of [
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 1],
      [2, 2],
    ]) {
      storage.addEpisode(series.id, {
        season,
        number,
        videoPath: `harbor-vine-2019/season-0${season}/e${number}.mp4`,
      });
    }
    return storage.listEpisodes(series.id);
  }

  it('answers an entry carrying the part-watched episode and its series', () => {
    const storage = freshStorage();
    const series = seedSeries(storage, 'Harbor & Vine', 3);
    const episodes = storage.listEpisodes(series.id);
    resumeAt(storage, episodes[1].id, 600, '2026-06-01T00:00:00.000Z');

    const [entry, ...rest] = storage.getSeriesHome().continueWatching;

    expect(rest).toEqual([]);
    expect(entry.series).toEqual({
      id: series.id,
      title: 'Harbor & Vine',
      posterPath: null,
    });
    expect(entry.episode).toMatchObject({
      id: episodes[1].id,
      season: 1,
      number: 2,
      resumePositionSeconds: 600,
    });
  });

  it('carries the series’ poster on the entry, so the card can draw its art', () => {
    const storage = freshStorage();
    const series = storage.addSeries({
      title: 'Harbor & Vine',
      posterPath: 'harbor-vine-2019/poster.jpg',
    });
    const episode = storage.addEpisode(series.id, {
      season: 1,
      number: 1,
      videoPath: 'harbor-vine-2019/season-01/e1.mp4',
    });
    resumeAt(storage, episode.id, 600, '2026-06-01T00:00:00.000Z');

    const [entry] = storage.getSeriesHome().continueWatching;

    expect(entry.series).toEqual({
      id: series.id,
      title: 'Harbor & Vine',
      posterPath: 'harbor-vine-2019/poster.jpg',
    });
  });

  it('answers one entry per series, for its earliest part-watched episode', () => {
    const storage = freshStorage();
    const episodes = seedTwoSeasons(storage);
    // S01E01 finished; S01E03 and S02E01 both part-watched, S02E01 the later.
    storage.setEpisodeWatched(episodes[0].id, true);
    resumeAt(storage, episodes[2].id, 300, '2026-06-01T00:00:00.000Z');
    resumeAt(storage, episodes[3].id, 120, '2026-06-02T00:00:00.000Z');

    const row = storage.getSeriesHome().continueWatching;

    expect(row).toHaveLength(1);
    expect([row[0].episode.season, row[0].episode.number]).toEqual([1, 3]);
  });

  it('answers no entry for a series with nothing part-watched', () => {
    const storage = freshStorage();
    const series = seedSeries(storage, 'Harbor & Vine', 2);
    seedSeries(storage, 'Lighthouse Keepers', 2);
    // A finished episode is nothing to continue; nor is an unstarted one.
    storage.setEpisodeWatched(storage.listEpisodes(series.id)[0].id, true);

    expect(storage.getSeriesHome().continueWatching).toEqual([]);
  });

  it('drops an episode from the row once it is marked watched', () => {
    const storage = freshStorage();
    const series = seedSeries(storage, 'Harbor & Vine', 2);
    const [first] = storage.listEpisodes(series.id);
    resumeAt(storage, first.id, 600, '2026-06-01T00:00:00.000Z');
    storage.setEpisodeWatched(first.id, true);

    expect(storage.getSeriesHome().continueWatching).toEqual([]);
  });

  it('orders the entries by when the family last watched, most recent first', () => {
    const storage = freshStorage();
    const firstOf = (title: string) =>
      storage.listEpisodes(seedSeries(storage, title, 2).id)[0];
    const alder = firstOf('Alder Street');
    const harbor = firstOf('Harbor & Vine');
    const lighthouse = firstOf('Lighthouse Keepers');
    resumeAt(storage, harbor.id, 60, '2026-06-01T00:00:00.000Z');
    resumeAt(storage, lighthouse.id, 60, '2026-06-03T00:00:00.000Z');
    resumeAt(storage, alder.id, 60, '2026-06-02T00:00:00.000Z');

    const row = storage.getSeriesHome().continueWatching;

    expect(row.map((entry) => entry.series.title)).toEqual([
      'Lighthouse Keepers',
      'Alder Street',
      'Harbor & Vine',
    ]);
  });

  it('caps the row at 15, keeping the most recently watched', () => {
    const storage = freshStorage();
    for (let n = 1; n <= 20; n += 1) {
      const title = `Show ${String(n).padStart(2, '0')}`;
      const series = seedSeries(storage, title, 1);
      resumeAt(
        storage,
        storage.listEpisodes(series.id)[0].id,
        60,
        new Date(Date.UTC(2026, 5, n)).toISOString()
      );
    }

    const row = storage.getSeriesHome().continueWatching;

    expect(row.map((entry) => entry.series.title)).toEqual(
      Array.from(
        { length: 15 },
        (_, index) => `Show ${String(20 - index).padStart(2, '0')}`
      )
    );
  });

  it('answers no in-progress movie among the entries', () => {
    const storage = freshStorage();
    storage.addMovie({
      title: 'Halfway',
      videoPath: 'Halfway/halfway.mp4',
      resumePositionSeconds: 600,
      lastWatchedAt: '2026-06-09T00:00:00.000Z',
    });
    const series = seedSeries(storage, 'Harbor & Vine', 2);
    resumeAt(
      storage,
      storage.listEpisodes(series.id)[0].id,
      60,
      '2026-06-01T00:00:00.000Z'
    );

    const row = storage.getSeriesHome().continueWatching;

    expect(row.map((entry) => entry.series.title)).toEqual(['Harbor & Vine']);
  });
});

// 87, Continue edit, Phase 4 (issue #818): the Continue row leaves out a
// series with a stamp and no later Last watched at on any of its episodes. The
// clause is the show's, not the drawn episode's, and runs before the limit.
describe('series browse: the Continue row without a series Removed from Continue', () => {
  const WATCHED_AT = '2026-06-01T00:00:00.000Z';
  const REMOVED_AT = '2026-07-01T00:00:00.000Z';
  const NEXT_EVENING = '2026-07-02T20:00:00.000Z';

  /** Run `write` with the clock stopped at `instant`. */
  function at(instant: string, write: () => void): void {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(instant));
    write();
    vi.useRealTimers();
  }

  const removeAt = (storage: LibraryStorage, seriesId: string) =>
    at(REMOVED_AT, () => {
      storage.setSeriesContinueRemoved(seriesId, true);
    });

  /** The row as `title number`, one per card. */
  const row = (storage: LibraryStorage) =>
    storage
      .getSeriesHome()
      .continueWatching.map(
        ({ series, episode }) => `${series.title} ${episode.number}`
      );

  /** Harbor & Vine, episodes 2 and 3 of 4 part-watched, and one other show. */
  function seedTwoShows(storage: LibraryStorage) {
    const harbor = seedSeries(storage, 'Harbor & Vine', 4);
    const episodes = storage.listEpisodes(harbor.id);
    resumeAt(storage, episodes[1].id, 600, WATCHED_AT);
    resumeAt(storage, episodes[2].id, 300, WATCHED_AT);
    const alder = seedSeries(storage, 'Alder Street', 1);
    resumeAt(
      storage,
      storage.listEpisodes(alder.id)[0].id,
      60,
      '2026-06-02T00:00:00.000Z'
    );
    expect(row(storage)).toEqual(['Alder Street 1', 'Harbor & Vine 2']);
    return { harbor, episodes };
  }

  it('leaves the series out, no other episode of it taking the place', () => {
    const storage = freshStorage();
    const { harbor } = seedTwoShows(storage);

    removeAt(storage, harbor.id);

    expect(row(storage)).toEqual(['Alder Street 1']);
  });

  it('leaves it out of the By genre rows’ Continue row too', () => {
    const storage = freshStorage();
    const { harbor } = seedTwoShows(storage);

    removeAt(storage, harbor.id);

    expect(
      storage
        .getSeriesRows({ sort: 'a-z' })
        .continueWatching.map((entry) => entry.series.title)
    ).toEqual(['Alder Street']);
  });

  it.each([
    ['the one its card drew', 1],
    ['a later part-watched one', 2],
    ['one never started before', 3],
  ])('brings it back after a Watch tick on %s', (_name, index) => {
    const storage = freshStorage();
    const { harbor, episodes } = seedTwoShows(storage);
    removeAt(storage, harbor.id);
    expect(row(storage)).toEqual(['Alder Street 1']);

    resumeAt(storage, episodes[index].id, 900, NEXT_EVENING);

    // Still one card, for its earliest part-watched episode.
    expect(row(storage).sort()).toEqual(['Alder Street 1', 'Harbor & Vine 2']);
  });

  it('brings it back when an episode is finished later', () => {
    const storage = freshStorage();
    const { harbor, episodes } = seedTwoShows(storage);
    removeAt(storage, harbor.id);
    expect(row(storage)).toEqual(['Alder Street 1']);

    at(NEXT_EVENING, () => {
      storage.setEpisodeWatched(episodes[1].id, true);
    });

    expect(row(storage)).toEqual(['Alder Street 1', 'Harbor & Vine 3']);
  });

  it('keeps a series out while every Last watched at is null, until its first Watch tick', () => {
    const storage = freshStorage();
    // Known only by its Sheet resume points: positions and no stamps.
    const series = seedSeries(storage, 'From the sheet', 2);
    const [first, second] = storage.listEpisodes(series.id);
    storage.setEpisodeResumePoint(first.id, 600);
    storage.setEpisodeResumePoint(second.id, 300);
    expect(row(storage)).toEqual(['From the sheet 1']);

    removeAt(storage, series.id);
    expect(row(storage)).toEqual([]);

    resumeAt(storage, second.id, 400, NEXT_EVENING);
    expect(row(storage)).toEqual(['From the sheet 1']);
  });

  it('lets the 16th series in when one of the 15 is removed', () => {
    const storage = freshStorage();
    const shows = Array.from({ length: 16 }, (_, index) => {
      const series = seedSeries(storage, `Show ${index + 1}`, 1);
      resumeAt(
        storage,
        storage.listEpisodes(series.id)[0].id,
        60,
        new Date(Date.UTC(2026, 4, index + 1)).toISOString()
      );
      return series;
    });
    expect(row(storage)).toHaveLength(15);
    expect(row(storage)).not.toContain('Show 1 1');

    removeAt(storage, shows[15].id);

    expect(row(storage)).toHaveLength(15);
    expect(row(storage)).not.toContain('Show 16 1');
    expect(row(storage)).toContain('Show 1 1');
  });
});

describe('series browse: listSeriesGenres', () => {
  it('answers each genre series carry, counted in series, with the series total', () => {
    const storage = freshStorage();
    seedShelf(storage);
    addSeriesAt(storage, '2026-01-04T00:00:00.000Z', {
      title: 'Untagged Show',
    });

    const { total, genres } = storage.listSeriesGenres();

    // Four series; Lighthouse Keepers is tagged twice, Untagged Show not at all.
    expect(total).toBe(4);
    expect(genres).toEqual([
      expect.objectContaining({ name: 'Drama', count: 2 }),
      expect.objectContaining({ name: 'Comedy', count: 1 }),
      expect.objectContaining({ name: 'Family', count: 1 }),
    ]);
  });

  it('counts no movie’s genre', () => {
    const storage = freshStorage();
    storage.addMovie({
      title: 'Halfway',
      videoPath: 'Halfway/halfway.mp4',
      genres: ['Action'],
    });
    addSeriesAt(storage, '2026-01-01T00:00:00.000Z', {
      title: 'Harbor & Vine',
      genres: ['Drama'],
    });

    const { total, genres } = storage.listSeriesGenres();

    expect(total).toBe(1);
    expect(genres.map((genre) => genre.name)).toEqual(['Drama']);
  });

  it('answers an empty library as no series and no genres', () => {
    expect(freshStorage().listSeriesGenres()).toEqual({
      total: 0,
      genres: [],
    });
  });
});

// --- the Shown rating (issue #373) ----------------------------------------------
//
// The Series tab's _Highest rated_ and Rating band read the **Shown
// rating** as the movie browse does: the household Rating, else — while **TMDB
// ratings** is on — the TMDB score rounded to half-star units. Every test names
// the preference it runs under.

describe('series browse: the Shown rating', () => {
  /** A series with no household Rating and only a TMDB score. */
  function addScored(
    storage: LibraryStorage,
    title: string,
    tmdbScore: number
  ) {
    const series = seedSeries(storage, title, 1);
    storage.enrichSeries(series.id, { tmdbScore });
    return series;
  }

  function addRated(storage: LibraryStorage, title: string, rating?: number) {
    return addSeriesAt(
      storage,
      new Date().toISOString(),
      rating === undefined ? { title } : { title, rating },
      1
    );
  }

  /** Three household Ratings and one TMDB-only series scoring 3½ ★. */
  function seedRatings(storage: LibraryStorage): void {
    addRated(storage, 'Top', 9);
    addRated(storage, 'Mid', 6);
    addRated(storage, 'Low', 2);
    addScored(storage, 'Scored', 7.4);
  }

  it('orders a TMDB-only series among the Ratings while TMDB ratings is on, and last while off', () => {
    const on = freshStorage();
    on.setTmdbRatings(true);
    seedRatings(on);
    const off = freshStorage();
    off.setTmdbRatings(false);
    seedRatings(off);

    expect(titles(on, { sort: 'highest-rated' })).toEqual([
      'Top',
      'Scored',
      'Mid',
      'Low',
    ]);
    expect(titles(off, { sort: 'highest-rated' })).toEqual([
      'Top',
      'Mid',
      'Low',
      'Scored',
    ]);
  });

  it('keeps a series drawing 3½ TMDB stars under 3+ stars while on, and drops it while off', () => {
    const on = freshStorage();
    on.setTmdbRatings(true);
    seedRatings(on);
    const off = freshStorage();
    off.setTmdbRatings(false);
    seedRatings(off);

    expect(titles(on, { sort: 'a-z', ratingBand: { from: 6 } })).toEqual([
      'Mid',
      'Scored',
      'Top',
    ]);
    expect(titles(off, { sort: 'a-z', ratingBand: { from: 6 } })).toEqual([
      'Mid',
      'Top',
    ]);
  });

  it('sorts a series with neither a Rating nor a score last, and filters it out, under either preference', () => {
    const seed = (storage: LibraryStorage) => {
      addRated(storage, 'Aardvark');
      addRated(storage, 'Mid', 6);
      addScored(storage, 'Zebra', 7);
    };
    const on = freshStorage();
    on.setTmdbRatings(true);
    seed(on);
    const off = freshStorage();
    off.setTmdbRatings(false);
    seed(off);

    // On: below the TMDB-only series, which now draws stars.
    expect(titles(on, { sort: 'highest-rated' })).toEqual([
      'Zebra',
      'Mid',
      'Aardvark',
    ]);
    expect(titles(on, { sort: 'a-z', ratingBand: { from: 1 } })).toEqual([
      'Mid',
      'Zebra',
    ]);
    // Off: among the unrated, which the TMDB-only series has rejoined.
    expect(titles(off, { sort: 'highest-rated' })).toEqual([
      'Mid',
      'Aardvark',
      'Zebra',
    ]);
    expect(titles(off, { sort: 'a-z', ratingBand: { from: 1 } })).toEqual([
      'Mid',
    ]);
  });

  // --- Precise ratings (issue #774): the TMDB score unrounded ---------------

  /** A household 7, TMDB-only 7.6, 7.4 and 6.6, and a title with neither. */
  function seedPrecise(storage: LibraryStorage): void {
    addRated(storage, 'Household', 7);
    addScored(storage, 'High', 7.6);
    addScored(storage, 'Near', 7.4);
    addScored(storage, 'Under', 6.6);
    addRated(storage, 'Blank');
  }

  it('lets a 7.6 pass a 7.5 floor and not a 7.4 or a household 7 while on; off, the household alone', () => {
    const storage = freshStorage();
    storage.setTmdbRatings(true);
    seedPrecise(storage);

    expect(titles(storage, { sort: 'a-z', ratingBand: { from: 7.5 } })).toEqual(
      ['High']
    );
    expect(titles(storage, { sort: 'a-z', ratingBand: { from: 8 } })).toEqual(
      []
    );
    // The unrated pass no floor, however low.
    expect(
      titles(storage, { sort: 'a-z', ratingBand: { from: 0.5 } })
    ).not.toContain('Blank');

    // Off: the household's ratings alone, as before.
    const off = freshStorage();
    off.setTmdbRatings(false);
    seedPrecise(off);
    expect(titles(off, { sort: 'a-z', ratingBand: { from: 7 } })).toEqual([
      'Household',
    ]);
    expect(titles(off, { sort: 'a-z', ratingBand: { from: 6.5 } })).toEqual([
      'Household',
    ]);
  });

  it('lets a household 7 and every score at or above 7 pass a 7 floor, and no 6.6, while on', () => {
    const storage = freshStorage();
    storage.setTmdbRatings(true);
    seedPrecise(storage);

    expect(titles(storage, { sort: 'a-z', ratingBand: { from: 7 } })).toEqual([
      'High',
      'Household',
      'Near',
    ]);
  });

  it('sorts a 7.4 above a household 7 and a 6.6, ties by title, the unrated last, while on; off as before', () => {
    const storage = freshStorage();
    storage.setTmdbRatings(true);
    seedPrecise(storage);
    addRated(storage, 'Another', 7);

    expect(titles(storage, { sort: 'highest-rated' })).toEqual([
      'High',
      'Near',
      'Another',
      'Household',
      'Under',
      'Blank',
    ]);

    // Off: the household's ratings, then every unrated title by name.
    storage.setTmdbRatings(false);
    expect(titles(storage, { sort: 'highest-rated' })).toEqual([
      'Another',
      'Household',
      'Blank',
      'High',
      'Near',
      'Under',
    ]);
  });

  it('sorts a score of 6.5 below a household 7 and above a 6, while on', () => {
    const storage = freshStorage();
    storage.setTmdbRatings(true);
    addRated(storage, 'Eight', 8);
    addRated(storage, 'Seven', 7);
    addRated(storage, 'Six', 6);
    addScored(storage, 'Halfway', 6.5);

    expect(titles(storage, { sort: 'highest-rated' })).toEqual([
      'Eight',
      'Seven',
      'Halfway',
      'Six',
    ]);
  });

  it('reads a flip of TMDB ratings on the next request, without a restart', () => {
    const storage = freshStorage();
    storage.setTmdbRatings(true);
    seedRatings(storage);
    expect(titles(storage, { sort: 'highest-rated' })).toEqual([
      'Top',
      'Scored',
      'Mid',
      'Low',
    ]);

    storage.setTmdbRatings(false);

    expect(titles(storage, { sort: 'highest-rated' })).toEqual([
      'Top',
      'Mid',
      'Low',
      'Scored',
    ]);
    expect(titles(storage, { sort: 'a-z', ratingBand: { from: 6 } })).toEqual([
      'Mid',
      'Top',
    ]);
  });
});
