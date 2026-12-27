// @vitest-environment node
//
// Series write — `addSeries` and `addEpisode` through `LibraryStorage` over a
// real `:memory:` database: the two inserts the importer writes a show
// through, read back through the series reads.

import { afterEach, describe, expect, it } from 'vitest';
import { join } from 'node:path';

import { createSqliteStorage } from '../..';
import { openDatabase, type SqliteDatabase } from '../../../db';
import {
  closeTracked,
  freshStorage,
  track,
} from '../../../test-support/freshStorage/freshStorage';
import { sandboxRoot } from '../../../test-support/sandboxRoot/sandboxRoot';

describe('series write: addSeries', () => {
  it('answers the assembled series, its genres in the order given', () => {
    const storage = freshStorage();

    const series = storage.addSeries({
      title: 'Harbor & Vine',
      year: 2019,
      endYear: 2023,
      creator: 'Mara Quinn',
      cast: ['Ana Vega', 'Tomas Bell'],
      genres: ['Drama', 'Comedy'],
    });

    expect(series).toMatchObject({
      title: 'Harbor & Vine',
      year: 2019,
      endYear: 2023,
      creator: 'Mara Quinn',
      cast: ['Ana Vega', 'Tomas Bell'],
      isFavorite: false,
      watched: false,
    });
    expect(series.genres.map((genre) => genre.name)).toEqual([
      'Drama',
      'Comedy',
    ]);
    expect(storage.getSeriesDetail(series.id)?.series).toEqual(series);
  });

  it('refuses a genre the pool does not hold, and commits nothing', () => {
    const storage = freshStorage();

    expect(() =>
      storage.addSeries({ title: 'Harbor & Vine', genres: ['Drama', 'Nope'] })
    ).toThrow();

    expect(storage.getSeriesHome().series).toEqual([]);
  });
});

describe('series write: addEpisode', () => {
  it('answers the episode unwatched at zero, never watched', () => {
    const storage = freshStorage();
    const series = storage.addSeries({ title: 'Harbor & Vine' });

    const episode = storage.addEpisode(series.id, {
      season: 1,
      number: 3,
      title: 'Low Tide',
      videoPath: 'harbor-vine/season-01/S01E03.mp4',
    });

    expect(episode).toMatchObject({
      seriesId: series.id,
      season: 1,
      number: 3,
      title: 'Low Tide',
      watched: false,
      resumePositionSeconds: 0,
      status: 'unwatched',
      lastWatchedAt: null,
      videoPath: 'harbor-vine/season-01/S01E03.mp4',
      subtitles: [],
    });
  });

  it('writes its subtitle tracks with it, in the order given', () => {
    const storage = freshStorage();
    const series = storage.addSeries({ title: 'Harbor & Vine' });

    storage.addEpisode(series.id, {
      season: 1,
      number: 1,
      videoPath: 'harbor-vine/season-01/S01E01.mp4',
      subtitles: [
        { path: 'harbor-vine/season-01/S01E01.en.srt', language: 'en' },
        { path: 'harbor-vine/season-01/S01E01.fa.srt', language: 'fa' },
      ],
    });

    const [episode] = storage.listEpisodes(series.id);
    expect(
      episode.subtitles.map(({ path, language }) => ({ path, language }))
    ).toEqual([
      { path: 'harbor-vine/season-01/S01E01.en.srt', language: 'en' },
      { path: 'harbor-vine/season-01/S01E01.fa.srt', language: 'fa' },
    ]);
  });

  it('refuses a second episode at one series, season and number', () => {
    const storage = freshStorage();
    const series = storage.addSeries({ title: 'Harbor & Vine' });
    const input = {
      season: 1,
      number: 1,
      videoPath: 'harbor-vine/season-01/S01E01.mp4',
    };
    storage.addEpisode(series.id, input);

    expect(() =>
      storage.addEpisode(series.id, { ...input, videoPath: 'other.mp4' })
    ).toThrow(/UNIQUE/);

    expect(storage.listEpisodes(series.id)).toHaveLength(1);
  });

  it('takes the same number under another season, or another series', () => {
    const storage = freshStorage();
    const harbor = storage.addSeries({ title: 'Harbor & Vine' });
    const lighthouse = storage.addSeries({ title: 'Lighthouse Keepers' });

    storage.addEpisode(harbor.id, { season: 1, number: 1, videoPath: 'a.mp4' });
    storage.addEpisode(harbor.id, { season: 2, number: 1, videoPath: 'b.mp4' });
    storage.addEpisode(lighthouse.id, {
      season: 1,
      number: 1,
      videoPath: 'c.mp4',
    });

    expect(storage.listEpisodes(harbor.id)).toHaveLength(2);
    expect(storage.listEpisodes(lighthouse.id)).toHaveLength(1);
  });
});

// 29 — Add a series, Phase 3 (issue #263): `addSeries(input, episodes)`.
//
// The **Movie form**'s series save writes the show and every episode it was
// handed at once, so a series is never in the library without the episodes
// the maintainer picked for it. One transaction: the series, its genres, its
// episodes and their tracks are written together, and a refused insert —
// an unknown genre, a duplicate episode — commits nothing at all. The
// importer keeps calling `addSeries(input)` and then `addEpisode`, so the
// one-argument call is exactly what it was.

describe('series write: addSeries with its episodes', () => {
  it('writes the series, its genres and its episodes together', () => {
    const storage = freshStorage();

    const series = storage.addSeries(
      { title: 'Harbor and Vine', year: 2019, genres: ['Drama', 'Comedy'] },
      [
        {
          season: 1,
          number: 1,
          title: 'Pilot',
          runtimeMinutes: 42,
          videoPath: 'harbor-and-vine-2019/season-01/S01E01.mp4',
        },
        {
          season: 1,
          number: 2,
          title: 'Low Tide',
          videoPath: 'harbor-and-vine-2019/season-01/S01E02.mp4',
          subtitles: [
            {
              path: 'harbor-and-vine-2019/season-01/S01E02.en.srt',
              language: 'English',
            },
          ],
        },
      ]
    );

    expect(series.title).toBe('Harbor and Vine');
    expect(series.genres.map((genre) => genre.name)).toEqual([
      'Drama',
      'Comedy',
    ]);
    const episodes = storage.listEpisodes(series.id);
    expect(
      episodes.map((episode) => [episode.season, episode.number, episode.title])
    ).toEqual([
      [1, 1, 'Pilot'],
      [1, 2, 'Low Tide'],
    ]);
    expect(episodes[0]).toMatchObject({
      seriesId: series.id,
      runtimeMinutes: 42,
      videoPath: 'harbor-and-vine-2019/season-01/S01E01.mp4',
      watched: false,
      resumePositionSeconds: 0,
    });
    expect(episodes[1].subtitles.map((track) => track.path)).toEqual([
      'harbor-and-vine-2019/season-01/S01E02.en.srt',
    ]);
  });

  it('commits nothing when a genre is unknown', () => {
    const storage = freshStorage();

    expect(() =>
      storage.addSeries({ title: 'Harbor and Vine', genres: ['Nope'] }, [
        { season: 1, number: 1, videoPath: 'a.mp4' },
      ])
    ).toThrow();

    expect(storage.getSeriesHome().series).toEqual([]);
    expect(storage.getSeriesHome().episodeCount).toBe(0);
  });

  it('commits nothing when two episodes share a season and number', () => {
    const storage = freshStorage();

    expect(() =>
      storage.addSeries({ title: 'Harbor and Vine', genres: ['Drama'] }, [
        { season: 1, number: 3, videoPath: 'a.mp4' },
        { season: 1, number: 3, videoPath: 'b.mp4' },
      ])
    ).toThrow();

    expect(storage.getSeriesHome().series).toEqual([]);
    expect(storage.getSeriesHome().episodeCount).toBe(0);
  });

  it('writes no episodes when given only the series, as the importer calls it', () => {
    const storage = freshStorage();

    const series = storage.addSeries({
      title: 'Harbor and Vine',
      genres: ['Drama'],
    });

    expect(storage.getSeriesHome().series.map((s) => s.id)).toEqual([
      series.id,
    ]);
    expect(storage.listEpisodes(series.id)).toEqual([]);
  });
});

// 29 — Add a series, Phase 4 (issue #264): each episode's subtitle tracks.
//
// `addSeries(input, episodes)` writes every episode's `episode_subtitles`
// rows in the same transaction as the series, in track order, and a refused
// insert commits no track along with no series and no episode.

describe('series write: addSeries with episode subtitles', () => {
  it('writes each episode’s tracks, in order, with their languages', () => {
    const storage = freshStorage();

    const series = storage.addSeries(
      { title: 'Harbor and Vine', year: 2019, genres: ['Drama'] },
      [
        {
          season: 1,
          number: 1,
          videoPath: 'harbor-and-vine-2019/season-01/S01E01.mp4',
          subtitles: [
            {
              path: 'harbor-and-vine-2019/season-01/S01E01.en.srt',
              language: 'English',
            },
            {
              path: 'harbor-and-vine-2019/season-01/S01E01.pt.srt',
              language: 'Portuguese',
            },
          ],
        },
        {
          season: 1,
          number: 2,
          videoPath: 'harbor-and-vine-2019/season-01/S01E02.mp4',
        },
      ]
    );

    const [pilot, lowTide] = storage.listEpisodes(series.id);
    expect(
      pilot.subtitles.map((track) => [track.path, track.language])
    ).toEqual([
      ['harbor-and-vine-2019/season-01/S01E01.en.srt', 'English'],
      ['harbor-and-vine-2019/season-01/S01E01.pt.srt', 'Portuguese'],
    ]);
    expect(lowTide.subtitles).toEqual([]);
  });

  it('commits no track when a later episode is refused', () => {
    const storage = freshStorage();

    expect(() =>
      storage.addSeries({ title: 'Harbor and Vine', genres: ['Drama'] }, [
        {
          season: 1,
          number: 1,
          videoPath: 'a.mp4',
          subtitles: [{ path: 'a.en.srt', language: 'English' }],
        },
        { season: 1, number: 1, videoPath: 'b.mp4' },
      ])
    ).toThrow();

    expect(storage.getSeriesHome().series).toEqual([]);
    expect(storage.getSeriesHome().episodeCount).toBe(0);

    // The library still takes the show cleanly afterwards: nothing of the
    // refused write is in the way.
    const series = storage.addSeries(
      { title: 'Harbor and Vine', genres: ['Drama'] },
      [
        {
          season: 1,
          number: 1,
          videoPath: 'a.mp4',
          subtitles: [{ path: 'a.en.srt', language: 'English' }],
        },
      ]
    );
    expect(storage.listEpisodes(series.id)[0].subtitles).toHaveLength(1);
  });
});

// --- 38 — Title editing, Slice 1: "delete a series" (issue #304) ------------

/** Rows in one table, read through a second connection's committed view. */
function countRows(db: SqliteDatabase, table: string): number {
  const row = db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {
    n: number;
  };
  return row.n;
}

/** Two episodes, the second with an English track, under Drama and Comedy. */
function addHarbor(storage: ReturnType<typeof freshStorage>, title = 'Harbor') {
  const slug = title.toLowerCase();
  return storage.addSeries({ title, year: 2019, genres: ['Drama', 'Comedy'] }, [
    {
      season: 1,
      number: 1,
      title: 'Pilot',
      videoPath: `${slug}-2019/season-01/S01E01.mp4`,
    },
    {
      season: 1,
      number: 2,
      title: 'Low Tide',
      videoPath: `${slug}-2019/season-01/S01E02.mp4`,
      subtitles: [
        { path: `${slug}-2019/season-01/S01E02.en.srt`, language: 'English' },
      ],
    },
  ]);
}

describe('series write: deleteSeries', () => {
  // Registered after the harness's own teardowns, so it runs first: the
  // on-disk database is closed before its sandbox is removed.
  afterEach(closeTracked);

  it('removes the series, its episodes, its genres and its subtitles', () => {
    const path = join(sandboxRoot('familyflix-series-delete-'), 'lib.db');
    const storage = track(createSqliteStorage(path));
    const series = addHarbor(storage);

    const before = track(openDatabase(path));
    expect(countRows(before, 'episodes')).toBe(2);
    expect(countRows(before, 'series_genres')).toBe(2);
    expect(countRows(before, 'episode_subtitles')).toBe(1);

    storage.deleteSeries(series.id);

    const probe = track(openDatabase(path));
    expect(countRows(probe, 'series')).toBe(0);
    expect(countRows(probe, 'episodes')).toBe(0);
    expect(countRows(probe, 'series_genres')).toBe(0);
    expect(countRows(probe, 'episode_subtitles')).toBe(0);
    // The Genre pool is not the series' to take.
    expect(countRows(probe, 'genres')).toBe(12);
    expect(storage.getSeriesDetail(series.id)).toBeNull();
  });

  it('takes the series’ Season posters with it (issue #322)', () => {
    const path = join(sandboxRoot('familyflix-series-delete-'), 'lib.db');
    const storage = track(createSqliteStorage(path));
    const series = addHarbor(storage);
    const kept = addHarbor(storage, 'Vine');
    storage.setSeasonPoster(series.id, 1, 'harbor-2019/S01-poster.jpg');
    storage.setSeasonPoster(kept.id, 1, 'vine-2019/S01-poster.jpg');

    storage.deleteSeries(series.id);

    const probe = track(openDatabase(path));
    expect(probe.prepare('SELECT series_id FROM season_posters').all()).toEqual(
      [{ series_id: kept.id }]
    );
  });

  it('leaves another series and its episodes alone', () => {
    const storage = freshStorage();
    const gone = addHarbor(storage, 'Harbor');
    const kept = addHarbor(storage, 'Vine');

    storage.deleteSeries(gone.id);

    expect(storage.getSeriesDetail(kept.id)?.series.title).toBe('Vine');
    expect(storage.listEpisodes(kept.id)).toHaveLength(2);
    expect(storage.getSeriesHome().series.map((s) => s.id)).toEqual([kept.id]);
  });

  it('is a silent no-op for an unknown id (idempotent)', () => {
    const storage = freshStorage();
    const kept = addHarbor(storage);

    expect(() =>
      storage.deleteSeries('00000000-0000-4000-8000-000000000000')
    ).not.toThrow();

    // The real series is untouched.
    expect(storage.listEpisodes(kept.id)).toHaveLength(2);
  });
});

// --- 38 — Title editing, Slice 4: "edit a series" (issue #307) --------------

/**
 * The edit the form sends for `series` with nothing changed: its fields as
 * they stand, and every held episode under its own id, its files as the
 * stored paths they already have. A test overrides only what it is about.
 */
function unchangedEdit(
  storage: ReturnType<typeof freshStorage>,
  seriesId: string
) {
  const detail = storage.getSeriesDetail(seriesId);
  if (detail === null) throw new Error(`No series ${seriesId}`);
  const { series } = detail;
  return {
    title: series.title,
    year: series.year,
    endYear: series.endYear,
    synopsis: series.synopsis,
    creator: series.creator,
    cast: series.cast,
    rating: series.rating,
    genres: series.genres.map((genre) => genre.name),
    posterPath: series.posterPath,
    backdropPath: series.backdropPath,
    episodes: storage.listEpisodes(seriesId).map((episode) => ({
      id: episode.id,
      season: episode.season,
      number: episode.number,
      title: episode.title,
      videoPath: episode.videoPath,
      subtitles: episode.subtitles.map(({ path, language }) => ({
        path,
        language,
      })),
    })),
  };
}

/** The held episodes as `[id, season, number]`, in the series' order. */
const numbering = (storage: ReturnType<typeof freshStorage>, id: string) =>
  storage
    .listEpisodes(id)
    .map((episode) => [episode.id, episode.season, episode.number]);

describe('series write: updateSeries', () => {
  it('writes the fields and answers the series as it now stands', () => {
    const storage = freshStorage();
    const series = addHarbor(storage);

    const outcome = storage.updateSeries(series.id, {
      ...unchangedEdit(storage, series.id),
      title: 'Harbor & Vine',
      creator: 'Mara Quinn',
      genres: ['Comedy'],
    });

    expect(outcome?.series).toMatchObject({
      id: series.id,
      title: 'Harbor & Vine',
      creator: 'Mara Quinn',
    });
    expect(
      storage.getSeriesDetail(series.id)?.series.genres.map((g) => g.name)
    ).toEqual(['Comedy']);
  });

  it('swaps two episodes’ numbers in one save — the Two-pass renumber', () => {
    const storage = freshStorage();
    const series = addHarbor(storage);
    const [pilot, lowTide] = storage.listEpisodes(series.id);
    const edit = unchangedEdit(storage, series.id);

    storage.updateSeries(series.id, {
      ...edit,
      episodes: [
        { ...edit.episodes[0], number: 2 },
        { ...edit.episodes[1], number: 1 },
      ],
    });

    expect(numbering(storage, series.id)).toEqual([
      [lowTide.id, 1, 1],
      [pilot.id, 1, 2],
    ]);
  });

  it('keeps a renumbered, retitled or re-videoed episode’s id, watch state, resume position and still', () => {
    const storage = freshStorage();
    const series = addHarbor(storage);
    const [pilot, lowTide] = storage.listEpisodes(series.id);
    storage.setEpisodeWatched(pilot.id, true);
    storage.setEpisodeResumePosition(lowTide.id, 600);
    storage.enrichEpisode(lowTide.id, {
      stillPath: 'harbor-2019/season-01/S01E02-still.jpg',
    });
    const edit = unchangedEdit(storage, series.id);

    storage.updateSeries(series.id, {
      ...edit,
      episodes: [
        { ...edit.episodes[0], season: 2, number: 5, title: 'The Pilot' },
        {
          ...edit.episodes[1],
          videoPath: 'harbor-2019/season-01/S01E02-recut.mp4',
        },
      ],
    });

    const after = storage.listEpisodes(series.id);
    const keptPilot = after.find((episode) => episode.id === pilot.id);
    const keptLowTide = after.find((episode) => episode.id === lowTide.id);
    expect(keptPilot).toMatchObject({
      season: 2,
      number: 5,
      title: 'The Pilot',
      watched: true,
    });
    expect(keptLowTide).toMatchObject({
      season: 1,
      number: 2,
      videoPath: 'harbor-2019/season-01/S01E02-recut.mp4',
      resumePositionSeconds: 600,
      stillPath: 'harbor-2019/season-01/S01E02-still.jpg',
    });
  });

  it('stores the Library folder of a replaced and of an added video, a renumbered one keeping its own', () => {
    const storage = freshStorage();
    const folder = storage.addLibraryFolder('E:/Shows');
    const series = addHarbor(storage);
    const linked = { videoFolderId: folder.id };
    const first = unchangedEdit(storage, series.id);
    storage.updateSeries(series.id, {
      ...first,
      episodes: [
        { ...first.episodes[0], ...linked, videoPath: 'Harbor/S01E01.mkv' },
        first.episodes[1],
        {
          ...linked,
          season: 1,
          number: 3,
          videoPath: 'Harbor/S01E03.mkv',
          subtitles: [],
        },
      ],
    });
    const videos = () =>
      storage
        .listEpisodes(series.id)
        .map((episode) => [episode.videoPath, episode.videoFolderId]);
    const lowTide = first.episodes[1].videoPath;
    expect(videos()).toEqual([
      ['Harbor/S01E01.mkv', folder.id],
      [lowTide, null],
      ['Harbor/S01E03.mkv', folder.id],
    ]);

    const second = unchangedEdit(storage, series.id);
    storage.updateSeries(series.id, {
      ...second,
      episodes: [{ ...second.episodes[0], number: 7 }],
    });

    expect(videos()).toEqual([['Harbor/S01E01.mkv', folder.id]]);
  });

  it('adds an episode the edit carries with no id, unwatched at zero', () => {
    const storage = freshStorage();
    const series = addHarbor(storage);
    const edit = unchangedEdit(storage, series.id);

    storage.updateSeries(series.id, {
      ...edit,
      episodes: [
        ...edit.episodes,
        {
          season: 1,
          number: 3,
          title: 'The Night Market',
          videoPath: 'harbor-2019/season-01/S01E03.mp4',
          subtitles: [],
        },
      ],
    });

    const added = storage.listEpisodes(series.id)[2];
    expect(added).toMatchObject({
      season: 1,
      number: 3,
      title: 'The Night Market',
      watched: false,
      resumePositionSeconds: 0,
    });
  });

  it('removes a held episode the edit leaves out, its tracks with it, and answers its files to clean up', () => {
    const storage = freshStorage();
    const series = addHarbor(storage);
    const [pilot] = storage.listEpisodes(series.id);
    const edit = unchangedEdit(storage, series.id);

    const outcome = storage.updateSeries(series.id, {
      ...edit,
      episodes: [edit.episodes[0]],
    });

    expect(storage.listEpisodes(series.id).map((e) => e.id)).toEqual([
      pilot.id,
    ]);
    expect(outcome?.removedPaths).toEqual(
      expect.arrayContaining([
        'harbor-2019/season-01/S01E02.mp4',
        'harbor-2019/season-01/S01E02.en.srt',
      ])
    );
    expect(outcome?.removedPaths).not.toContain(
      'harbor-2019/season-01/S01E01.mp4'
    );
  });

  it('answers null for a series the library does not hold, changing nothing', () => {
    const storage = freshStorage();
    const kept = addHarbor(storage);

    expect(
      storage.updateSeries('00000000-0000-4000-8000-000000000000', {
        ...unchangedEdit(storage, kept.id),
        title: 'Elsewhere',
        episodes: [],
      })
    ).toBeNull();
    expect(storage.getSeriesDetail(kept.id)?.series.title).toBe('Harbor');
    expect(storage.listEpisodes(kept.id)).toHaveLength(2);
  });

  it('refuses an episode id the series does not hold, and a refusal partway changes nothing', () => {
    const storage = freshStorage();
    const series = addHarbor(storage, 'Harbor');
    const other = addHarbor(storage, 'Vine');
    const before = numbering(storage, series.id);
    const edit = unchangedEdit(storage, series.id);
    const stranger = unchangedEdit(storage, other.id).episodes[0];

    // The method is there, so a throw below is the refusal and not its absence.
    expect(storage.updateSeries).toBeTypeOf('function');
    expect(() =>
      storage.updateSeries(series.id, {
        ...edit,
        title: 'Harbor & Vine',
        // A swap first, so the placeholders would have been written…
        episodes: [
          { ...edit.episodes[0], number: 2 },
          { ...edit.episodes[1], number: 1 },
          // …then an episode of another show, refused.
          { ...stranger, number: 9 },
        ],
      })
    ).toThrow();

    expect(storage.getSeriesDetail(series.id)?.series.title).toBe('Harbor');
    expect(numbering(storage, series.id)).toEqual(before);
    expect(storage.listEpisodes(other.id)).toHaveLength(2);
  });

  it('refuses a pair of numbers twice, changing nothing', () => {
    const storage = freshStorage();
    const series = addHarbor(storage);
    const before = numbering(storage, series.id);
    const edit = unchangedEdit(storage, series.id);

    // The method is there, so a throw below is the refusal and not its absence.
    expect(storage.updateSeries).toBeTypeOf('function');
    expect(() =>
      storage.updateSeries(series.id, {
        ...edit,
        episodes: [edit.episodes[0], { ...edit.episodes[1], number: 1 }],
      })
    ).toThrow();

    expect(numbering(storage, series.id)).toEqual(before);
  });
});

// --- 38 — Title editing, Slice 5: "Source file" (issue #308) ----------------

describe('series write: an episode’s Source file', () => {
  it('reads back the Source file an insert was given', () => {
    const storage = freshStorage();
    const series = storage.addSeries({ title: 'Harbor' }, [
      {
        season: 1,
        number: 1,
        videoPath: 'harbor/season-01/S01E01.mp4',
        sourceFile: 'Season 01/Harbor.S01E01.Pilot.mp4',
      },
    ]);
    storage.addEpisode(series.id, {
      season: 1,
      number: 2,
      videoPath: 'harbor/season-01/S01E02.mp4',
      sourceFile: 'Season 01/Harbor.S01E02.mp4',
    });

    expect(
      storage.listEpisodes(series.id).map((episode) => episode.sourceFile)
    ).toEqual([
      'Season 01/Harbor.S01E01.Pilot.mp4',
      'Season 01/Harbor.S01E02.mp4',
    ]);
  });

  it('reads an episode inserted with none as null', () => {
    const storage = freshStorage();
    const series = addHarbor(storage);

    expect(
      storage.listEpisodes(series.id).map((episode) => episode.sourceFile)
    ).toEqual([null, null]);
  });
});

// --- 42 — Review at scale refactor (issue #366): the Season posters ---------
//
// The form's series add and edit carry **Season posters** beside the
// episodes: each written in the save's own transaction, read back through
// `getSeriesDetail`, and a replaced or removed one's old file answered for
// cleanup only once the edit has committed.

/** Each season's poster as the series page reads it, by season number. */
const seasonPosters = (storage: ReturnType<typeof freshStorage>, id: string) =>
  storage
    .getSeriesDetail(id)
    ?.seasons.map((season) => [season.number, season.posterPath]);

describe('series write: Season posters', () => {
  // Registered after the harness's own teardowns, so it runs first: the
  // on-disk database is closed before its sandbox is removed.
  afterEach(closeTracked);

  it('records an add’s Season posters with the series', () => {
    const storage = freshStorage();

    const series = storage.addSeries(
      { title: 'Harbor', year: 2019 },
      [
        { season: 1, number: 1, videoPath: 'harbor-2019/season-01/S01E01.mp4' },
        { season: 2, number: 1, videoPath: 'harbor-2019/season-02/S02E01.mp4' },
      ],
      [{ season: 2, posterPath: 'harbor-2019/S02-poster.jpg' }]
    );

    expect(seasonPosters(storage, series.id)).toEqual([
      [1, null],
      [2, 'harbor-2019/S02-poster.jpg'],
    ]);
  });

  it('records none when the add’s episodes are refused', () => {
    const path = join(sandboxRoot('familyflix-series-posters-'), 'lib.db');
    const storage = track(createSqliteStorage(path));

    expect(() =>
      storage.addSeries(
        { title: 'Harbor' },
        [
          { season: 1, number: 1, videoPath: 'harbor/S01E01.mp4' },
          { season: 1, number: 1, videoPath: 'harbor/S01E01-again.mp4' },
        ],
        [{ season: 1, posterPath: 'harbor/S01-poster.jpg' }]
      )
    ).toThrow();

    const probe = track(openDatabase(path));
    expect(countRows(probe, 'series')).toBe(0);
    expect(countRows(probe, 'season_posters')).toBe(0);
  });

  it('sets one, removes one and keeps a season the edit leaves out', () => {
    const storage = freshStorage();
    const series = storage.addSeries(
      { title: 'Harbor', year: 2019 },
      [
        { season: 1, number: 1, videoPath: 'harbor-2019/season-01/S01E01.mp4' },
        { season: 2, number: 1, videoPath: 'harbor-2019/season-02/S02E01.mp4' },
        { season: 3, number: 1, videoPath: 'harbor-2019/season-03/S03E01.mp4' },
      ],
      [
        { season: 2, posterPath: 'harbor-2019/S02-poster.jpg' },
        { season: 3, posterPath: 'harbor-2019/S03-poster.jpg' },
      ]
    );

    storage.updateSeries(series.id, {
      ...unchangedEdit(storage, series.id),
      seasonPosters: [
        { season: 1, posterPath: 'harbor-2019/S01-poster.jpg' },
        { season: 2, posterPath: null },
      ],
    });

    expect(seasonPosters(storage, series.id)).toEqual([
      [1, 'harbor-2019/S01-poster.jpg'],
      [2, null],
      [3, 'harbor-2019/S03-poster.jpg'],
    ]);
  });

  it('answers a replaced or removed poster’s old file to clean up, and not a kept one’s', () => {
    const storage = freshStorage();
    const series = storage.addSeries(
      { title: 'Harbor', year: 2019 },
      [
        { season: 1, number: 1, videoPath: 'harbor-2019/season-01/S01E01.mp4' },
        { season: 2, number: 1, videoPath: 'harbor-2019/season-02/S02E01.mp4' },
        { season: 3, number: 1, videoPath: 'harbor-2019/season-03/S03E01.mp4' },
      ],
      [
        { season: 1, posterPath: 'harbor-2019/S01-poster.jpg' },
        { season: 2, posterPath: 'harbor-2019/S02-poster.jpg' },
        { season: 3, posterPath: 'harbor-2019/S03-poster.jpg' },
      ]
    );

    const outcome = storage.updateSeries(series.id, {
      ...unchangedEdit(storage, series.id),
      seasonPosters: [
        { season: 1, posterPath: 'harbor-2019/S01-poster-2.jpg' },
        { season: 2, posterPath: null },
      ],
    });

    expect(outcome?.removedPaths).toEqual(
      expect.arrayContaining([
        'harbor-2019/S01-poster.jpg',
        'harbor-2019/S02-poster.jpg',
      ])
    );
    expect(outcome?.removedPaths).not.toContain('harbor-2019/S03-poster.jpg');
    expect(outcome?.removedPaths).not.toContain('harbor-2019/S01-poster-2.jpg');
  });
});

// 59, Rebuild whole, Phase 3 (issue #550): the write types carry what a
// sheet gives a new title, so an import keeps the heart, the TMDB rating and
// the Watched.
describe('series write: the fields a sheet gives a new title', () => {
  it('addSeries stores its heart and its TMDB rating', () => {
    const storage = freshStorage();

    const series = storage.addSeries({
      title: 'Harbor & Vine',
      isFavorite: true,
      tmdbScore: 7.8,
    });

    expect(series).toMatchObject({ isFavorite: true, tmdbScore: 7.8 });
    expect(storage.getSeriesDetail(series.id)?.series).toMatchObject({
      isFavorite: true,
      tmdbScore: 7.8,
    });
  });

  it('addEpisode stores a watched episode as watched, at zero', () => {
    const storage = freshStorage();
    const series = storage.addSeries({ title: 'Harbor & Vine' });

    const episode = storage.addEpisode(series.id, {
      season: 1,
      number: 1,
      videoPath: 'harbor-vine/season-01/S01E01.mp4',
      watched: true,
    });

    expect(episode).toMatchObject({
      watched: true,
      resumePositionSeconds: 0,
      status: 'watched',
    });
    expect(
      storage.getSeriesDetail(series.id)?.seasons[0].episodes[0]
    ).toMatchObject({ watched: true, status: 'watched' });
  });
});

// 60, Rebuild edges (issue #579): `addEpisodeSubtitles`, the write a held
// episode takes the tracks of languages it lacks through, appending after
// its held tracks and never touching them.
describe('series write: addEpisodeSubtitles', () => {
  /** A series of one episode holding `subtitles`, and how to read it back. */
  function heldEpisode(subtitles: { path: string; language: string }[]) {
    const storage = freshStorage();
    const series = storage.addSeries({ title: 'Harbor & Vine' }, [
      {
        season: 1,
        number: 1,
        videoPath: 'harbor-vine/season-01/S01E01.mp4',
        subtitles,
      },
    ]);
    const [episode] = storage.listEpisodes(series.id);
    /** The episode's tracks, as a fresh read assembles them. */
    const tracks = () => storage.listEpisodes(series.id)[0].subtitles;
    return { storage, episode, tracks };
  }

  it('appends the tracks after the held ones, in the order given', () => {
    const { storage, episode, tracks } = heldEpisode([
      { path: 'harbor-vine/season-01/S01E01.en.srt', language: 'English' },
    ]);

    storage.addEpisodeSubtitles(episode.id, [
      { path: 'harbor-vine/season-01/S01E01.fr.srt', language: 'French' },
      { path: 'harbor-vine/season-01/S01E01.nl.srt', language: 'Dutch' },
    ]);

    expect(tracks().map((s) => [s.path, s.language, s.position])).toEqual([
      ['harbor-vine/season-01/S01E01.en.srt', 'English', 0],
      ['harbor-vine/season-01/S01E01.fr.srt', 'French', 1],
      ['harbor-vine/season-01/S01E01.nl.srt', 'Dutch', 2],
    ]);
  });

  it('leaves the held tracks their ids and positions', () => {
    const { storage, episode, tracks } = heldEpisode([
      { path: 'harbor-vine/season-01/S01E01.en.srt', language: 'English' },
      { path: 'harbor-vine/season-01/S01E01.pt.srt', language: 'Portuguese' },
    ]);

    storage.addEpisodeSubtitles(episode.id, [
      { path: 'harbor-vine/season-01/S01E01.fr.srt', language: 'French' },
    ]);

    expect(tracks().slice(0, 2)).toEqual(episode.subtitles);
  });

  it('starts at position 0 for an episode with no tracks', () => {
    const { storage, episode, tracks } = heldEpisode([]);

    storage.addEpisodeSubtitles(episode.id, [
      { path: 'harbor-vine/season-01/S01E01.en.srt', language: 'English' },
    ]);

    expect(tracks().map((s) => [s.path, s.position])).toEqual([
      ['harbor-vine/season-01/S01E01.en.srt', 0],
    ]);
  });

  it('writes nothing for an empty list', () => {
    const { storage, episode, tracks } = heldEpisode([
      { path: 'harbor-vine/season-01/S01E01.en.srt', language: 'English' },
    ]);

    storage.addEpisodeSubtitles(episode.id, []);

    expect(tracks()).toEqual(episode.subtitles);
  });
});

// --- 66, Missing videos, Phase 3: "take out gone episodes" (issue #637) -----
//
// `removeEpisodes(seriesId, episodeIds)` is the **Take out** of a show's gone
// episodes: it deletes those rows (their tracks by cascade) and answers the
// **Stored paths** no row points at any more, for the importer to unlink.

describe('series write: removeEpisodes', () => {
  afterEach(closeTracked);

  it('deletes the rows and their tracks, keeping the rest of the series', () => {
    const path = join(sandboxRoot('familyflix-series-remove-'), 'lib.db');
    const storage = track(createSqliteStorage(path));
    const series = addHarbor(storage);
    const [pilot, lowTide] = storage.listEpisodes(series.id);

    storage.removeEpisodes(series.id, [lowTide.id]);

    expect(storage.listEpisodes(series.id).map((e) => e.id)).toEqual([
      pilot.id,
    ]);
    const probe = track(openDatabase(path));
    expect(countRows(probe, 'episodes')).toBe(1);
    expect(countRows(probe, 'episode_subtitles')).toBe(0);
    expect(countRows(probe, 'series')).toBe(1);
    expect(countRows(probe, 'series_genres')).toBe(2);
  });

  it('answers the removed episodes’ Stored paths', () => {
    const storage = freshStorage();
    const series = addHarbor(storage);
    const [, lowTide] = storage.listEpisodes(series.id);

    const removed = storage.removeEpisodes(series.id, [lowTide.id]);

    expect([...removed].sort()).toEqual([
      'harbor-2019/season-01/S01E02.en.srt',
      'harbor-2019/season-01/S01E02.mp4',
    ]);
  });

  it('answers only paths no remaining row points at', () => {
    const storage = freshStorage();
    const series = storage.addSeries(
      { title: 'Harbor', year: 2019, posterPath: 'harbor-2019/poster.jpg' },
      [
        {
          season: 1,
          number: 1,
          videoPath: 'harbor-2019/season-01/S01E01.mp4',
          stillPath: 'harbor-2019/season-01/shared-still.jpg',
          subtitles: [
            {
              path: 'harbor-2019/season-01/shared.en.srt',
              language: 'English',
            },
          ],
        },
        {
          season: 1,
          number: 2,
          videoPath: 'harbor-2019/season-01/S01E02.mp4',
          stillPath: 'harbor-2019/season-01/shared-still.jpg',
          subtitles: [
            {
              path: 'harbor-2019/season-01/shared.en.srt',
              language: 'English',
            },
          ],
        },
      ],
      [{ season: 1, posterPath: 'harbor-2019/S01-poster.jpg' }]
    );
    const [, second] = storage.listEpisodes(series.id);

    const removed = storage.removeEpisodes(series.id, [second.id]);

    expect(removed).toEqual(['harbor-2019/season-01/S01E02.mp4']);
  });

  it('never answers a Linked video, which is not the app’s to remove', () => {
    const storage = freshStorage();
    const folder = storage.addLibraryFolder(
      sandboxRoot('familyflix-series-remove-linked-')
    );
    const series = storage.addSeries({ title: 'Harbor', year: 2019 }, [
      {
        season: 1,
        number: 1,
        videoPath: 'Harbor (2019)/Season 01/S01E01.mp4',
        videoFolderId: folder.id,
      },
    ]);
    const [pilot] = storage.listEpisodes(series.id);

    const removed = storage.removeEpisodes(series.id, [pilot.id]);

    expect(removed).toEqual([]);
    expect(storage.listEpisodes(series.id)).toEqual([]);
  });
});
