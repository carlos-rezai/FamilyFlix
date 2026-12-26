// @vitest-environment node
//
// 78, Reset round trip, Phase 1 (issue #736): the pick fills.
//
// The **Reset round trip**: a library linked, scanned and Synced, its
// **Decision** picked, then Factory reset, linked and scanned again, comes
// back the same library, art included. A pick's art reaches the Title folder
// through the **Touched fill**: every storage write names the titles it
// touched (the **Library change**), and the **Layout fill** fills each one
// `LAYOUT_FILL_DELAY_MS` after the last touch. On the code before this step
// a picked show's art never reached its folder, and it came back bare.
//
// Through the real router as `main.ts` composes it: Die Hard and Tidewater
// from the importer's fixtures copied into a sandboxed Library folder, a real
// `Media`, the absent Playback component, the real **Library sheet writer**
// and the real Layout fill, both wired to `LibraryStorage.onChange` as
// `main.ts` wires them. `fakeTmdb` answers Die Hard Confident and Tidewater
// with two possible matches.

import express from 'express';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { isAbsolute, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-export/createImporter/createImporter';
import { createLayoutFill } from '../import-export/createLayoutFill/createLayoutFill';
import {
  createLibrarySheet,
  LIBRARY_SHEET,
} from '../import-export/createLibrarySheet/createLibrarySheet';
import { readSheet } from '../import-export/readSheet/readSheet';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { createMedia } from '../media/createMedia/createMedia';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import {
  fakeTmdb,
  TMDB_KEY,
  tmdbImageBytes,
  tmdbMovieDetail,
  tmdbMovieResult,
  tmdbSeason,
  tmdbTvDetail,
  tmdbTvResult,
} from '../test-support/fakeTmdb/fakeTmdb';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { closeTracked, track } from '../test-support/freshStorage/freshStorage';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleSync } from '../test-support/idleSync/idleSync';
import { LIBRARY_FIXTURE } from '../test-support/libraryFixture/libraryFixture';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { SERIES_FIXTURE } from '../test-support/seriesFixture/seriesFixture';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import {
  ENRICH_FIELDS,
  type EnrichmentRun,
  type ImportRun,
  type Subtitle,
} from '@/types';

const servers: Server[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

const DIE_HARD_ID = 562;
/** Tidewater's two possible matches; the maintainer picks the first. */
const TIDEWATER_ID = 71912;
const TIDEWATER_OTHER_ID = 71913;
/** The Season poster the maintainer chooses again after the pick. */
const RECHOSEN_SEASON_POSTER = '/tidewater-s01-b.jpg';

const episodeOf = (number: number, name: string) => ({
  episode_number: number,
  name,
  air_date: `2018-03-0${number}`,
  runtime: 50,
  still_path: `/tidewater-s01e0${number}.jpg`,
});

/** Die Hard Confident, Tidewater two shows of the same name and year. */
function knowsTheLibrary() {
  return fakeTmdb({
    searches: {
      'Die Hard': [tmdbMovieResult(DIE_HARD_ID, 'Die Hard', 1988)],
    },
    movies: [tmdbMovieDetail(DIE_HARD_ID, 'Die Hard', 1988)],
    tvSearches: {
      Tidewater: [
        tmdbTvResult(TIDEWATER_ID, 'Tidewater', 2018),
        tmdbTvResult(TIDEWATER_OTHER_ID, 'Tidewater', 2018),
      ],
    },
    shows: [
      tmdbTvDetail(TIDEWATER_ID, 'Tidewater', 2018),
      tmdbTvDetail(TIDEWATER_OTHER_ID, 'Tidewater', 2018),
    ],
    seasons: {
      [TIDEWATER_ID]: {
        1: tmdbSeason(
          1,
          [episodeOf(1, 'Low Water'), episodeOf(2, 'The Crossing')],
          { poster_path: '/tidewater-s01.jpg' }
        ),
      },
    },
    seasonImages: {
      [TIDEWATER_ID]: {
        1: [
          { file_path: '/tidewater-s01.jpg', vote_average: 5 },
          { file_path: RECHOSEN_SEASON_POSTER, vote_average: 4 },
        ],
      },
    },
  });
}

interface Api {
  storage: LibraryStorage;
  baseUrl: string;
  /** The managed media directory, where held art and tracks land. */
  media: string;
  /** The Library folder's path on disk. */
  root: string;
  /** Every pending Touched fill, then the sheet, written now. */
  flush: () => Promise<void>;
  /** Every pending Touched fill filled now, the sheet left to its own. */
  flushFill: () => Promise<void>;
  /** Every pending sheet written now, the fill left to its own. */
  flushSheet: () => Promise<void>;
  /** The scripted TMDB, so a suite can hold a Sync in flight. */
  tmdb: ReturnType<typeof knowsTheLibrary>;
}

/**
 * Die Hard and Tidewater in a Library folder: Die Hard with its poster and
 * tracks but no backdrop, so the Sync's own fill has one to write; Tidewater
 * with its videos and track and no art at all, so all of its art is the
 * pick's. Behind a listening API composed as `main.ts` composes it.
 */
function freshApi(): Api {
  const dir = sandboxRoot('familyflix-reset-round-trip-');
  const media = join(dir, 'media');
  mkdirSync(media);
  const root = join(dir, 'Movies');
  mkdirSync(root);
  const dieHard = join(root, 'Die Hard (1988)');
  const tidewater = join(root, 'Tidewater (2018)');
  cpSync(join(LIBRARY_FIXTURE, 'root', 'Die Hard (1988)'), dieHard, {
    recursive: true,
  });
  rmSync(join(dieHard, 'Images', 'backdrop.jpg'));
  cpSync(join(SERIES_FIXTURE, 'root', 'Tidewater (2018)'), tidewater, {
    recursive: true,
  });
  rmSync(join(tidewater, 'Season 01', 'Images'), { recursive: true });

  const storage = track(createSqliteStorage(join(dir, 'familyflix.db')));
  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(
    media,
    { ...fixedSlot(null), remove: () => ({ ok: true }) },
    (id) => storage.libraryFolders().find((f) => f.id === id)?.path ?? null
  );
  // As `main.ts` wires them: the sheet, the fill, one listener for both.
  const librarySheet = createLibrarySheet({ storage });
  const layoutFill = createLayoutFill({
    storage,
    media: mediaDomain,
    librarySheet,
  });
  storage.onChange((folderIds, titleIds) => {
    librarySheet.touch(folderIds);
    // Optional only so the code before this step fails on what it leaves
    // in the folder, not on a missing method.
    layoutFill.touch?.(titleIds);
  });
  const frameFill = idleFrameFill();
  const importer = createImporter({
    storage,
    media: mediaDomain,
    playback,
    librarySheet,
    layoutFill,
    frameFill,
  });
  const tmdb = knowsTheLibrary();
  const enrichment = createEnrichment({
    storage,
    client: tmdb,
    media: mediaDomain,
    playback,
    layoutFill,
  });

  const app = express();
  app.use(
    '/api',
    createApiRouter(
      storage,
      media,
      playback,
      mediaDomain,
      importer,
      enrichment,
      layoutFill,
      frameFill,
      idleRelocate(),
      idleClipSweep(),
      idleSync()
    )
  );
  const server = app.listen(0);
  servers.push(server);
  const { port } = server.address() as AddressInfo;
  return {
    storage,
    baseUrl: `http://127.0.0.1:${port}`,
    media,
    root,
    flush: async () => {
      await layoutFill.flush?.();
      await librarySheet.flush();
    },
    flushFill: async () => {
      await layoutFill.flush?.();
    },
    flushSheet: () => librarySheet.flush(),
    tmdb,
  };
}

const post = (url: string, body?: unknown) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

/** The Current import run once it reaches review. */
async function importReview(api: Api): Promise<ImportRun> {
  return vi.waitFor(
    async () => {
      const response = await fetch(`${api.baseUrl}/api/import/current`);
      expect(response.status).toBe(200);
      const run = (await response.json()) as ImportRun;
      expect(run.phase).toBe('review');
      return run;
    },
    { timeout: 10_000, interval: 20 }
  );
}

/** The Current Sync once it reaches review. */
async function syncReview(api: Api): Promise<EnrichmentRun> {
  return vi.waitFor(
    async () => {
      const response = await fetch(`${api.baseUrl}/api/enrichment/current`);
      expect(response.status).toBe(200);
      const run = (await response.json()) as EnrichmentRun;
      expect(run.phase).toBe('review');
      return run;
    },
    { timeout: 10_000, interval: 20 }
  );
}

/** The Library folder listed, scanned whole, and the scan closed. */
async function linkAndScan(api: Api): Promise<void> {
  expect(
    (await post(`${api.baseUrl}/api/library-folders`, { path: api.root }))
      .status
  ).toBe(201);
  expect(
    (
      await post(`${api.baseUrl}/api/library-folders/scan`, {
        enrich: false,
        mode: 'link',
        scope: 'all',
      })
    ).status
  ).toBe(201);
  await importReview(api);
  expect((await post(`${api.baseUrl}/api/import/current/cancel`)).status).toBe(
    204
  );
}

/** Settles nothing: what the Sync wrote stays pending. */
const leftPending = (): Promise<void> => Promise.resolve();

/**
 * The original library: linked and scanned, Synced, Tidewater's Decision
 * picked, the Sync closed and everything pending written. Answers the Sync's
 * review as it stood before the pick.
 */
async function originalLibrary(
  api: Api,
  settle: (api: Api) => Promise<void> = (each) => each.flush()
): Promise<EnrichmentRun> {
  await linkAndScan(api);
  api.storage.setTmdbKey(TMDB_KEY);

  expect(
    (
      await post(`${api.baseUrl}/api/enrichment`, {
        scope: 'all',
        fields: [...ENRICH_FIELDS],
      })
    ).status
  ).toBe(201);
  const review = await syncReview(api);
  const decision = review.decisions.find((each) => each.title === 'Tidewater');
  expect(decision?.kind).toBe('ambiguous');
  if (decision === undefined) {
    throw new Error('Tidewater left no Decision');
  }
  const picked = await post(
    `${api.baseUrl}/api/enrichment/current/decisions/${encodeURIComponent(decision.id)}/pick`,
    { tmdbId: TIDEWATER_ID }
  );
  expect(picked.status).toBe(204);
  expect(
    (await post(`${api.baseUrl}/api/enrichment/current/cancel`)).status
  ).toBe(204);

  await settle(api);
  return review;
}

/** A Factory reset, then the Library folder linked and scanned again. */
async function resetAndRebuild(api: Api): Promise<void> {
  expect((await post(`${api.baseUrl}/api/reset`)).status).toBe(204);
  await linkAndScan(api);
  await api.flush();
}

/** A file's content by its stored path, so a copy under a new name compares equal. */
function contentOf(api: Api, stored: string | null): string | null {
  if (stored === null) {
    return null;
  }
  const path = isAbsolute(stored) ? stored : join(api.media, stored);
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

const tracksOf = (api: Api, subtitles: readonly Subtitle[]) =>
  subtitles.map((track) => ({
    language: track.language,
    content: contentOf(api, track.path),
  }));

/**
 * The library as a maintainer would compare it: every title with its fields,
 * heart, Status, TMDB id and rating, and the content of each piece of art and
 * each track; never an id, a timestamp or a stored file's name.
 */
function libraryOf(api: Api) {
  const { storage } = api;
  const movies = storage.listMovies({ sort: 'a-z' }).map((listed) => {
    const movie = storage.getMovie(listed.id);
    if (movie === null) {
      throw new Error(`the library lost ${listed.title}`);
    }
    return {
      title: movie.title,
      year: movie.year,
      runtimeMinutes: movie.runtimeMinutes,
      genres: movie.genres.map((genre) => genre.name).sort(),
      director: movie.director,
      cast: movie.cast,
      synopsis: movie.synopsis,
      rating: movie.rating,
      tmdbScore: movie.tmdbScore,
      tmdbId: movie.tmdbId,
      status: movie.status,
      isFavorite: movie.isFavorite,
      subtitles: tracksOf(api, movie.subtitles),
      poster: contentOf(api, movie.posterPath),
      backdrop: contentOf(api, movie.backdropPath),
    };
  });
  const series = storage
    .getSeriesHome()
    .series.map((each) => storage.getSeriesDetail(each.id))
    .map((detail) => {
      if (detail === null) {
        throw new Error('the library lost a series');
      }
      const { series: show, seasons } = detail;
      return {
        title: show.title,
        year: show.year,
        genres: show.genres.map((genre) => genre.name).sort(),
        creator: show.creator,
        cast: show.cast,
        synopsis: show.synopsis,
        rating: show.rating,
        tmdbScore: show.tmdbScore,
        tmdbId: show.tmdbId,
        isFavorite: show.isFavorite,
        poster: contentOf(api, show.posterPath),
        backdrop: contentOf(api, show.backdropPath),
        seasons: seasons.map((season) => ({
          number: season.number,
          poster: contentOf(api, season.posterPath),
          episodes: season.episodes.map((episode) => ({
            season: episode.season,
            number: episode.number,
            title: episode.title,
            airDate: episode.airDate,
            runtimeMinutes: episode.runtimeMinutes,
            status: episode.status,
            subtitles: tracksOf(api, episode.subtitles),
            still: contentOf(api, episode.stillPath),
          })),
        })),
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
  return { movies, series };
}

/** Every file under a directory, relative to it with forward slashes. */
function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name)
        .slice(dir.length + 1)
        .split(/[\\/]/)
        .join('/')
    )
    .sort();
}

describe('POST /api/reset, then link and scan: the Reset round trip', () => {
  it('gives back the library as it stood, art included', async () => {
    const api = freshApi();
    await originalLibrary(api);
    const original = libraryOf(api);
    expect(original.series[0]?.poster).not.toBeNull();

    await resetAndRebuild(api);

    expect(libraryOf(api)).toEqual(original);
  });

  it('leaves the picked show’s poster, Season poster and Stills in its Title folder', async () => {
    const api = freshApi();
    await originalLibrary(api);

    await resetAndRebuild(api);

    expect(filesUnder(join(api.root, 'Tidewater (2018)'))).toEqual(
      expect.arrayContaining([
        'Images/poster.jpg',
        'Season 01/Images/poster.jpg',
        'Season 01/Images/Stills/S01E01.jpg',
        'Season 01/Images/Stills/S01E02.jpg',
      ])
    );
  });

  it('still logs the Sync’s own fill as its ↓ lines', async () => {
    const api = freshApi();

    const review = await originalLibrary(api);

    expect(
      review.log.some(
        (line) => line.text.startsWith('↓') && line.text.includes('backdrop')
      )
    ).toBe(true);
    expect(filesUnder(join(api.root, 'Die Hard (1988)', 'Images'))).toEqual([
      'backdrop.jpg',
      'poster.jpg',
    ]);
  });
});

// 78, Reset round trip, Phase 2 (issue #737): the sheet sees it.
//
// A fill that writes touches its folder's **Library sheet**, so the sheet's
// **Path cells** are never left blank by timing. The pick touches the sheet
// and the fill at once; the sheet's own delay ends first, reading Tidewater's
// Title folder before the fill writes into it. With no other edit, the
// fill's own touch rewrites the sheet.
describe('POST /api/reset round trip: the sheet sees the pick’s fill', () => {
  it('names Tidewater’s filled poster in its Poster cell', async () => {
    const api = freshApi();

    await originalLibrary(api, async (each) => {
      await each.flushSheet();
      await each.flushFill();
      await each.flushSheet();
    });

    const rows = await readSheet(
      readFileSync(join(api.root, ...LIBRARY_SHEET.split('/'))),
      'familyflix-library.csv'
    );
    expect(
      rows.find((row) => row.type === 'Series' && row.title === 'Tidewater')
    ).toMatchObject({ poster: 'Tidewater (2018)/Images/poster.jpg' });
  });
});

// 78, Reset round trip, Phase 5 (issue #740): In progress comes back.
//
// The **Library sheet** has no resume column: a title's Status cell is all it
// keeps of a watch. The **Sheet resume point** reads an `In progress` cell
// back as a resume position of 1 second, not watched, with no
// `last_watched_at` invented, so an In progress film and episode come back
// In progress. On the code before this step the **Sheet reader** put
// `in progress` on its no-list and both came back Unwatched.
describe('POST /api/reset round trip: In progress comes back', () => {
  /** The original library with Die Hard and Tidewater S01E01 half watched. */
  async function halfWatched(api: Api): Promise<void> {
    await originalLibrary(api);
    const dieHard = api.storage
      .listMovies({ sort: 'a-z' })
      .find((movie) => movie.title === 'Die Hard');
    const tidewater = api.storage.getSeriesHome().series[0];
    const detail =
      tidewater === undefined
        ? null
        : api.storage.getSeriesDetail(tidewater.id);
    const pilot = detail?.seasons[0]?.episodes.find(
      (episode) => episode.number === 1
    );
    if (dieHard === undefined || pilot === undefined) {
      throw new Error('the original library lost Die Hard or S01E01');
    }
    api.storage.setResumePosition(dieHard.id, 1234);
    api.storage.setEpisodeResumePosition(pilot.id, 987);
    await api.flush();
  }

  it('brings an In progress film back In progress at 1 second, never stamped', async () => {
    const api = freshApi();
    await halfWatched(api);

    await resetAndRebuild(api);

    const listed = api.storage
      .listMovies({ sort: 'a-z' })
      .find((movie) => movie.title === 'Die Hard');
    const movie = listed === undefined ? null : api.storage.getMovie(listed.id);
    expect(movie).toMatchObject({
      status: 'in-progress',
      watched: false,
      resumePositionSeconds: 1,
      lastWatchedAt: null,
    });
  });

  it('brings an In progress episode back In progress at 1 second, never stamped', async () => {
    const api = freshApi();
    await halfWatched(api);

    await resetAndRebuild(api);

    const tidewater = api.storage.getSeriesHome().series[0];
    const detail =
      tidewater === undefined
        ? null
        : api.storage.getSeriesDetail(tidewater.id);
    const episodes = detail?.seasons[0]?.episodes ?? [];
    expect(
      episodes.map((episode) => ({
        number: episode.number,
        status: episode.status,
        watched: episode.watched,
        resumePositionSeconds: episode.resumePositionSeconds,
        lastWatchedAt: episode.lastWatchedAt,
      }))
    ).toEqual([
      {
        number: 1,
        status: 'in-progress',
        watched: false,
        resumePositionSeconds: 1,
        lastWatchedAt: null,
      },
      {
        number: 2,
        status: 'unwatched',
        watched: false,
        resumePositionSeconds: 0,
        lastWatchedAt: null,
      },
    ]);
  });
});

// 79, Replaced art, Phase 1 (issue #743): a re-chosen Season poster reaches
// the folder.
//
// The pick's fill wrote TMDB's first Season poster into Tidewater's Title
// folder. The maintainer then chooses another in a single-series Sync. The
// **Layout fill** wrote the first, its **Fill record** shows it unchanged
// and its source has changed, so it is **Replaced art**: the folder holds the
// re-chosen poster, and a Factory reset brings that one back. On the code
// before this step the slot was occupied and passed over, and TMDB's first
// came back.
describe('POST /api/reset round trip: a re-chosen Season poster comes back', () => {
  /** The original library, then Tidewater's Season 1 poster chosen again. */
  async function rechosen(api: Api): Promise<void> {
    await originalLibrary(api);
    const tidewater = api.storage.getSeriesHome().series[0];
    if (tidewater === undefined) {
      throw new Error('the original library lost Tidewater');
    }
    expect(
      (
        await post(`${api.baseUrl}/api/enrichment`, {
          scope: 'single',
          seriesId: tidewater.id,
          fields: [...ENRICH_FIELDS],
        })
      ).status
    ).toBe(201);
    await syncReview(api);
    const chosen = await post(
      `${api.baseUrl}/api/enrichment/current/seasons/1/poster`,
      { path: RECHOSEN_SEASON_POSTER }
    );
    expect(chosen.status).toBe(200);
    expect(
      (await post(`${api.baseUrl}/api/enrichment/current/cancel`)).status
    ).toBe(204);
    await api.flush();
  }

  /** The bytes of Tidewater's held Season 1 poster. */
  function heldSeasonPoster(api: Api): string | null {
    const tidewater = api.storage.getSeriesHome().series[0];
    const detail =
      tidewater === undefined
        ? null
        : api.storage.getSeriesDetail(tidewater.id);
    const stored = detail?.seasons.find(
      (season) => season.number === 1
    )?.posterPath;
    if (stored === undefined || stored === null) {
      return null;
    }
    const path = isAbsolute(stored) ? stored : join(api.media, stored);
    return readFileSync(path, 'utf8');
  }

  it('holds the re-chosen Season poster after the reset, not TMDB’s first', async () => {
    const api = freshApi();
    await rechosen(api);
    expect(heldSeasonPoster(api)).toBe(tmdbImageBytes(RECHOSEN_SEASON_POSTER));

    await resetAndRebuild(api);

    expect(heldSeasonPoster(api)).toBe(tmdbImageBytes(RECHOSEN_SEASON_POSTER));
  });
});

// 84, End-to-end tests, issue #791: a Factory reset writes what is pending
// first.
//
// The **Layout fill** and the **Library sheet** each wait
// `LIBRARY_SHEET_DELAY_MS` after the last change. A **Factory reset** within
// that wait of a settled **Decision** erased the library with the pick's fill
// and sheet row still unwritten, so the round trip brought Tidewater back
// with the **Default poster**, no **Season poster** and no TMDB cells. The
// route writes both before it erases, after its two `409` refusals.
describe('POST /api/reset round trip: the reset writes what is pending first', () => {
  /** Tidewater's row in the Library folder's sheet as it stands on disk. */
  async function tidewaterRow(api: Api) {
    const rows = await readSheet(
      readFileSync(join(api.root, ...LIBRARY_SHEET.split('/'))),
      'familyflix-library.csv'
    );
    return rows.find(
      (row) => row.type === 'Series' && row.title === 'Tidewater'
    );
  }

  it('leaves the pick’s art in its Title folder when nothing was flushed', async () => {
    const api = freshApi();
    await originalLibrary(api, leftPending);

    await resetAndRebuild(api);

    expect(filesUnder(join(api.root, 'Tidewater (2018)'))).toEqual(
      expect.arrayContaining([
        'Images/poster.jpg',
        'Season 01/Images/poster.jpg',
      ])
    );
  });

  it('leaves the pick’s TMDB cells in the Library sheet when nothing was flushed', async () => {
    const api = freshApi();
    await originalLibrary(api, leftPending);

    await resetAndRebuild(api);

    expect(await tidewaterRow(api)).toMatchObject({
      tmdbId: TIDEWATER_ID,
      poster: 'Tidewater (2018)/Images/poster.jpg',
    });
  });

  it('brings the pick’s poster and Season poster back when nothing was flushed', async () => {
    const api = freshApi();
    await originalLibrary(api, leftPending);

    await resetAndRebuild(api);

    const show = libraryOf(api).series.find(
      (each) => each.title === 'Tidewater'
    );
    expect(show?.tmdbId).toBe(TIDEWATER_ID);
    expect(show?.poster).not.toBeNull();
    expect(show?.seasons[0]?.poster).not.toBeNull();
  });

  it('writes nothing pending when it refuses over a running Sync', async () => {
    const api = freshApi();
    await originalLibrary(api, leftPending);
    const dieHard = api.storage
      .listMovies({ sort: 'a-z' })
      .find((movie) => movie.title === 'Die Hard');
    if (dieHard === undefined) {
      throw new Error('the original library lost Die Hard');
    }
    const sheetPath = join(api.root, ...LIBRARY_SHEET.split('/'));
    const sheetBefore = existsSync(sheetPath) ? readFileSync(sheetPath) : null;
    const filesBefore = filesUnder(join(api.root, 'Tidewater (2018)'));
    const held = api.tmdb.hold('movie');
    try {
      expect(
        (
          await post(`${api.baseUrl}/api/enrichment`, {
            scope: 'single',
            movieId: dieHard.id,
            fields: ['synopsis'],
          })
        ).status
      ).toBe(201);
      await held.reached;

      expect((await post(`${api.baseUrl}/api/reset`)).status).toBe(409);

      expect(filesUnder(join(api.root, 'Tidewater (2018)'))).toEqual(
        filesBefore
      );
      expect(existsSync(sheetPath) ? readFileSync(sheetPath) : null).toEqual(
        sheetBefore
      );
      expect(api.storage.libraryFolders()).toHaveLength(1);
    } finally {
      held.release();
      await syncReview(api);
      await api.flush();
    }
  });
});
