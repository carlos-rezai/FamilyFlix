// @vitest-environment node
//
// 94, Library sync, Phase 4 (issue #914): `createSync` over the linked folders
// alone.
//
// `start({ source: 'folders' })` answers an outcome (`started` with the first
// **Current sync** snapshot, `busy`, or `no-folders`) and goes on in the
// background; `current()` says where it has got to, and `last()` holds the
// last one that finished. One start finds what is new, what changed and what
// is missing in every folder listed, scanned before or not, linking each video
// where it lies. An unreachable folder is skipped and named. `total` is `null`
// until every video is counted, and `done` counts the videos settled.
//
// Phase 5 (issue #915): the second stage, details for the titles the run added
// that have a **Sync gap**, by an enrichment of the sync's own over a scripted
// TMDB. With no key, a refused one or no connection the folders sync anyway,
// and `detailsSkipped` says which from the first stage on.
//
// Phase 7 (issue #918): a title TMDB can't settle files `several`, a card per
// match, or `none`; `pickMatch` and `searchMatch` settle them from what the
// Problem holds.
//
// Phase 9 (issue #920): a cancel leaves the run as `cancelled`, naming the stage
// it stopped, until the next start. Imports go folder by folder, each folder
// stamped, and its sheet's hash recorded, as its last title settles, so the
// next sync picks up exactly what was left.
//
// Phase 12 (issue #924): `start({ source: 'sheet', sheetPath })` is an Import
// from spreadsheet, the same run: `first` counts the rows read, `second` the
// titles to add, and no details are fetched. `sheet` holds the file and how many
// rows it has.
//
// The runs are real: the film fixture and small shows in sandboxed Library
// folders, a real library, a real importer, a real `Media`.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSync, type Sync } from './createSync';
import {
  createEnrichment,
  type Enrichment,
} from '../../enrichment/createEnrichment/createEnrichment';
import {
  createImporter,
  type Importer,
  type ReviewOutcome,
} from '../../import-export/createImporter/createImporter';
import { sheetHashOf } from '../../import-export/sheetHashOf/sheetHashOf';
import type { LibraryStorage } from '../../library';
import { createMedia, type Media } from '../../media/createMedia/createMedia';
import { createPlayback } from '../../playback/createPlayback/createPlayback';
import {
  fakeTmdb,
  reviewed,
  TMDB_KEY,
  tmdbMovieDetail,
  tmdbMovieResult,
  tmdbSeason,
  tmdbTvDetail,
  tmdbTvResult,
  type FakeTmdb,
  type TmdbScript,
} from '../../test-support/fakeTmdb/fakeTmdb';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import { FIXTURE_VIDEO } from '../../test-support/fixtureVideo/fixtureVideo';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { heldCopy } from '../../test-support/heldCopy/heldCopy';
import { idleFrameFill } from '../../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../../test-support/idleLayoutFill/idleLayoutFill';
import { idleLibrarySheet } from '../../test-support/idleLibrarySheet/idleLibrarySheet';
import { newMovie } from '../../test-support/newMovie/newMovie';
import {
  LIBRARY_FIXTURE,
  libraryFixture,
} from '../../test-support/libraryFixture/libraryFixture';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { ENRICH_FIELDS, type CurrentSync, type ImportRun } from '@/types';

/** The one folder whose read fails; `null` for none. */
const failing = vi.hoisted(() => ({ dir: null as string | null }));

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  const readdir = ((path: unknown, ...rest: unknown[]) =>
    failing.dir !== null && String(path) === failing.dir
      ? Promise.reject(new Error('EACCES: permission denied'))
      : (actual.readdir as (...args: unknown[]) => Promise<unknown>)(
          path,
          ...rest
        )) as typeof actual.readdir;
  return { ...actual, default: { ...actual, readdir }, readdir };
});

afterEach(() => {
  failing.dir = null;
});

interface Box {
  storage: LibraryStorage;
  importer: Importer;
  sync: Sync;
  /** The TMDB the sync's own enrichment asks. */
  tmdb: FakeTmdb;
  /** A second enrichment over the same library: a **Fetch details**. */
  detailsOver: (client: FakeTmdb) => Enrichment;
  /** The managed media directory. */
  media: string;
  /** Where the test makes the family's folders. */
  disk: string;
}

function sandbox(
  seam: (real: Media) => Media = (real) => real,
  script: TmdbScript = {}
): Box {
  const dir = sandboxRoot('familyflix-sync-');
  const media = join(dir, 'media');
  const disk = join(dir, 'disk');
  mkdirSync(media);
  mkdirSync(disk);

  const storage = freshStorage();
  const managed = seam(createMedia(media, unfittedArt()));
  const playback = createPlayback(
    media,
    fixedSlot(null),
    (id) =>
      storage.libraryFolders().find((folder) => folder.id === id)?.path ?? null
  );
  const layoutFill = idleLayoutFill();
  const importer = createImporter({
    storage,
    media: managed,
    playback,
    librarySheet: idleLibrarySheet(),
    layoutFill,
    frameFill: idleFrameFill(),
  });
  const detailsOver = (client: FakeTmdb) =>
    createEnrichment({ storage, client, media: managed, playback, layoutFill });
  const tmdb = fakeTmdb(script);
  return {
    storage,
    importer,
    sync: createSync({ storage, importer, enrichment: detailsOver(tmdb) }),
    tmdb,
    detailsOver,
    media,
    disk,
  };
}

/** A copy of the two films, Amelie and Die Hard, as a listed Library folder. */
function listFilms(box: Box, name = 'Movies') {
  mkdirSync(join(box.disk, name));
  const { root } = libraryFixture(join(box.disk, name));
  return box.storage.addLibraryFolder(root);
}

/** Puts one episode of a show on disk, under a folder. */
function putEpisode(folder: string, episode: number): void {
  const season = join(folder, 'Tidewater (2018)', 'Season 01');
  mkdirSync(season, { recursive: true });
  cpSync(FIXTURE_VIDEO, join(season, `Tidewater S01E0${episode}.mp4`));
}

/** A listed Library folder holding the first episode of one show. */
function listShows(box: Box, name = 'Series') {
  const path = join(box.disk, name);
  putEpisode(path, 1);
  return box.storage.addLibraryFolder(path);
}

/** A listed Library folder that is not on this machine any more. */
function listUnplugged(box: Box, name = 'Unplugged') {
  const path = join(box.disk, name);
  mkdirSync(path);
  const folder = box.storage.addLibraryFolder(path);
  rmSync(path, { recursive: true });
  return folder;
}

const nextLook = () => new Promise((resolve) => setTimeout(resolve, 2));

/** Waits for the sync to finish, answering every snapshot seen on the way. */
async function untilFinished(sync: Sync): Promise<CurrentSync[]> {
  const seen: CurrentSync[] = [];
  const deadline = Date.now() + 10_000;
  for (;;) {
    const run = sync.current();
    if (run !== null) {
      seen.push(run);
      if (run.phase === 'finished') {
        return seen;
      }
    }
    if (Date.now() > deadline) {
      throw new Error(`the sync never finished: ${JSON.stringify(run)}`);
    }
    await nextLook();
  }
}

/** Starts a sync that must be taken, and answers its first snapshot. */
async function started(sync: Sync): Promise<CurrentSync> {
  const outcome = await sync.start({ source: 'folders' });
  if (outcome.kind !== 'started') {
    throw new Error(`the sync was not started: ${outcome.kind}`);
  }
  return outcome.run;
}

/** One whole sync, answered as it finished. */
async function syncOnce(sync: Sync): Promise<CurrentSync> {
  await started(sync);
  const seen = await untilFinished(sync);
  return seen[seen.length - 1];
}

async function untilImportReview(importer: Importer): Promise<ImportRun> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const run = importer.current();
    if (run?.phase === 'review') {
      return run;
    }
    if (Date.now() > deadline) {
      throw new Error('the scan never reached review');
    }
    await nextLook();
  }
}

const titlesOf = (storage: LibraryStorage) =>
  storage
    .listMovies({ sort: 'a-z' })
    .map((movie) => movie.title)
    .sort();

describe('createSync: one press over every linked folder', () => {
  it('adds the new titles of every folder, a film and a show alike', async () => {
    const box = sandbox();
    listFilms(box);
    listShows(box);

    const run = await syncOnce(box.sync);

    expect(titlesOf(box.storage)).toEqual(['Amelie', 'Die Hard']);
    expect(
      box.storage.getSeriesHome().series.map((show) => show.title)
    ).toEqual(['Tidewater']);
    expect(run).toMatchObject({
      source: 'folders',
      added: 3,
      foldersChecked: 2,
      unreachable: [],
      raised: 0,
      problems: [],
    });
  });

  it('links each video where it lies, copying none', async () => {
    const box = sandbox();
    const folder = listFilms(box);

    await syncOnce(box.sync);

    const films = box.storage.listMovies({ sort: 'a-z' });
    expect(films.map((film) => film.videoFolderId)).toEqual([
      folder.id,
      folder.id,
    ]);
    expect(films.map((film) => film.videoPath).sort()).toEqual([
      'Amelie (2001)/Amelie.mp4',
      'Die Hard (1988)/Die.Hard.1988.1080p.mp4',
    ]);
    const kept = readdirSync(box.media, { recursive: true }).map(String);
    expect(kept.filter((path) => path.endsWith('.mp4'))).toEqual([]);
  });

  it('takes a new episode of a held show in a folder scanned before, adding no title', async () => {
    const box = sandbox();
    const folder = listShows(box);
    await syncOnce(box.sync);
    putEpisode(folder.path, 2);

    const run = await syncOnce(box.sync);

    const [show] = box.storage.getSeriesHome().series;
    const seasons = box.storage.getSeriesDetail(show.id)?.seasons ?? [];
    expect(seasons.map((season) => season.episodes.length)).toEqual([2]);
    expect(run.added).toBe(0);
  });

  it('files a title whose video is gone, and keeps it in the library', async () => {
    const box = sandbox();
    const folder = listFilms(box);
    await syncOnce(box.sync);
    rmSync(join(folder.path, 'Amelie (2001)'), { recursive: true });

    const run = await syncOnce(box.sync);

    expect(run.raised).toBe(1);
    expect(run.problems).toEqual([
      expect.objectContaining({ kind: 'missing', title: 'Amelie' }),
    ]);
    expect(titlesOf(box.storage)).toContain('Amelie');
  });

  it('answers no-folders with none listed, holding no run', async () => {
    const { sync } = sandbox();

    expect(await sync.start({ source: 'folders' })).toEqual({
      kind: 'no-folders',
    });
    expect(sync.current()).toBeNull();
  });
});

describe('createSync: a folder that cannot be reached', () => {
  it('is skipped and named, and the others sync', async () => {
    const box = sandbox();
    const unplugged = listUnplugged(box);
    listFilms(box);

    const run = await syncOnce(box.sync);

    expect(run.unreachable).toEqual([unplugged.path]);
    expect(run.foldersChecked).toBe(1);
    expect(run.added).toBe(2);
    expect(titlesOf(box.storage)).toEqual(['Amelie', 'Die Hard']);
  });

  it('files none of its titles as missing', async () => {
    const box = sandbox();
    const folder = listFilms(box);
    await syncOnce(box.sync);
    rmSync(folder.path, { recursive: true });

    const run = await syncOnce(box.sync);

    expect(run.unreachable).toEqual([folder.path]);
    expect(run.problems).toEqual([]);
  });
});

describe('createSync: the count', () => {
  it('starts with no total, and shows only the whole one from then on', async () => {
    const box = sandbox();
    listFilms(box);
    listShows(box);

    const first = await started(box.sync);
    const seen = await untilFinished(box.sync);

    expect(first).toMatchObject({
      phase: 'first',
      done: 0,
      total: null,
      finishedAt: null,
      cancelledIn: null,
    });
    const totals = new Set(seen.map((run) => run.total));
    totals.delete(null);
    expect([...totals]).toEqual([3]);
    // Nothing is settled before it is counted, and the count never goes back.
    expect(
      seen.filter((run) => run.total === null).every((run) => run.done === 0)
    ).toBe(true);
    const done = seen.map((run) => run.done);
    expect(done).toEqual([...done].sort((a, b) => a - b));
    expect(seen[seen.length - 1].done).toBe(3);
  });

  it('counts videos already held as settled', async () => {
    const box = sandbox();
    listFilms(box);
    await syncOnce(box.sync);

    expect(await syncOnce(box.sync)).toMatchObject({
      total: 2,
      done: 2,
      added: 0,
    });
  });

  it('counts a left-out video as settled, and leaves it out', async () => {
    const box = sandbox();
    const folder = listFilms(box);
    box.storage.leaveOut([
      { folderId: folder.id, videoPath: 'Amelie (2001)/Amelie.mp4' },
    ]);

    expect(await syncOnce(box.sync)).toMatchObject({
      total: 2,
      done: 2,
      added: 1,
    });
    expect(titlesOf(box.storage)).toEqual(['Die Hard']);
  });

  it('settles every video: held, new, on a Problem and found again', async () => {
    const box = sandbox();
    const films = listFilms(box);
    const shows = listShows(box);
    await syncOnce(box.sync);
    // One held episode beside a new one, one no number can be read off.
    putEpisode(shows.path, 2);
    const season = join(shows.path, 'Tidewater (2018)', 'Season 01');
    cpSync(FIXTURE_VIDEO, join(season, 'Behind the scenes.mp4'));
    // A folder of two videos, which is asked about.
    const pair = join(films.path, 'Northwind (1990)');
    mkdirSync(pair);
    cpSync(FIXTURE_VIDEO, join(pair, 'One.mp4'));
    cpSync(FIXTURE_VIDEO, join(pair, 'Two.mp4'));
    // A held film whose folder was renamed.
    renameSync(
      join(films.path, 'Amelie (2001)'),
      join(films.path, 'Amelie Poulain (2001)')
    );

    const run = await syncOnce(box.sync);

    expect(run).toMatchObject({ total: 7, done: 7, added: 0 });
  });

  it('names the folder being read while it reads it', async () => {
    const hold = heldCopy('poster.png');
    const box = sandbox(hold.seam);
    const folder = listFilms(box);
    await started(box.sync);
    await hold.reached;

    const during = box.sync.current();

    expect(during).toMatchObject({
      phase: 'first',
      total: 2,
      folderId: folder.id,
    });
    expect(during?.done).toBeLessThan(2);
    expect(during?.currentItem.startsWith(folder.path)).toBe(true);
    hold.release();
    await untilFinished(box.sync);
    expect(box.sync.current()?.folderId).toBeNull();
  });
});

describe('createSync: the run it holds', () => {
  it('has none, and no last one, before the first start', () => {
    const { sync } = sandbox();

    expect(sync.current()).toBeNull();
    expect(sync.last()).toBeNull();
  });

  it('keeps the finished run as the current and the last one', async () => {
    const box = sandbox();
    listFilms(box);

    const run = await syncOnce(box.sync);

    expect(run.finishedAt).toMatch(/^\d{4}-\d\d-\d\dT.*Z$/);
    expect(run.startedAt <= String(run.finishedAt)).toBe(true);
    expect(box.sync.current()).toEqual(run);
    expect(box.sync.last()).toEqual(run);
  });

  it('keeps the last one while the next is still running', async () => {
    const hold = heldCopy('poster.png');
    const box = sandbox(hold.seam);
    listShows(box);
    const first = await syncOnce(box.sync);
    listFilms(box);

    const second = await started(box.sync);
    await hold.reached;

    expect(second.id).not.toBe(first.id);
    expect(box.sync.last()).toEqual(first);
    hold.release();
    await untilFinished(box.sync);
    expect(box.sync.last()?.id).toBe(second.id);
  });
});

describe('createSync: one run at a time', () => {
  it('refuses a second sync, and the first goes on to its end', async () => {
    const hold = heldCopy('poster.png');
    const box = sandbox(hold.seam);
    listFilms(box);
    const first = await started(box.sync);
    await hold.reached;

    expect(await box.sync.start({ source: 'folders' })).toEqual({
      kind: 'busy',
    });

    hold.release();
    const seen = await untilFinished(box.sync);
    expect(seen[seen.length - 1]).toMatchObject({ id: first.id, added: 2 });
  });

  it('refuses while the importer runs a scan of its own, and never answers that scan as a sync', async () => {
    const hold = heldCopy('poster.png');
    const box = sandbox(hold.seam);
    const folder = listFilms(box);
    await box.importer.scan([folder]);
    await hold.reached;

    expect(await box.sync.start({ source: 'folders' })).toEqual({
      kind: 'busy',
    });
    expect(box.sync.current()).toBeNull();

    hold.release();
    await untilImportReview(box.importer);
    expect(box.sync.current()).toBeNull();
    expect(box.sync.last()).toBeNull();
  });

  it('starts over a scan of the importer’s own waiting in review', async () => {
    const box = sandbox();
    const folder = listFilms(box);
    await box.importer.scan([folder]);
    await untilImportReview(box.importer);

    expect((await syncOnce(box.sync)).added).toBe(0);
  });
});

describe('createSync.cancel', () => {
  it('stops the run, leaving no half-added title, and lets another start', async () => {
    const hold = heldCopy('poster.png');
    const box = sandbox(hold.seam);
    listFilms(box);
    const { id } = await started(box.sync);
    await hold.reached;

    const stopped = box.sync.cancel();
    // At once, the title in flight still being rolled back.
    const cancelled = { id, phase: 'cancelled', cancelledIn: 'first' };
    expect(box.sync.current()).toMatchObject(cancelled);
    expect(box.sync.running()).toBe(false);
    hold.release();
    await stopped;

    expect(box.sync.current()).toMatchObject(cancelled);
    expect(titlesOf(box.storage)).not.toContain('Amelie');
    expect(existsSync(join(box.media, 'amelie-2001'))).toBe(false);
    // A cancelled run never becomes the Last sync.
    expect(box.sync.last()).toBeNull();
    await syncOnce(box.sync);
    expect(titlesOf(box.storage)).toEqual(['Amelie', 'Die Hard']);
  });

  it('is harmless with no run', async () => {
    const { sync } = sandbox();

    await expect(sync.cancel()).resolves.toBeUndefined();
  });
});

/**
 * A listed Library folder of films, each with a poster to hold its import at,
 * and a sheet of the maintainer's own that gives each its director.
 */
function listSheeted(box: Box, name: string, films: [string, string][]) {
  const path = join(box.disk, name);
  mkdirSync(join(path, '_meta'), { recursive: true });
  for (const [title, year] of films) {
    const folder = join(path, `${title} (${year})`);
    mkdirSync(folder);
    cpSync(FIXTURE_VIDEO, join(folder, `${title}.mp4`));
    cpSync(
      join(LIBRARY_FIXTURE, 'root', AMELIE, 'Images', 'poster.png'),
      join(folder, 'Images', 'poster.png')
    );
  }
  writeFileSync(
    join(path, '_meta', 'familyflix-library.csv'),
    [
      'Type,Folder,Title,Year,Director',
      ...films.map(
        ([title, year]) =>
          `Movie,${title} (${year}),${title},${year},${title} Hand`
      ),
    ].join('\n')
  );
  return box.storage.addLibraryFolder(path);
}

/** Whether a folder is stamped, and whether its sheet's hash is recorded. */
function recordOf(
  { storage }: Box,
  { id, path }: { id: string; path: string }
) {
  const sheet = join(path, '_meta', 'familyflix-library.csv');
  const listed = storage.libraryFolders().find((folder) => folder.id === id);
  return {
    stamped: typeof listed?.scannedAt === 'string',
    hashed: storage.sheetHash(id) === sheetHashOf(readFileSync(sheet)),
  };
}

const RECORDED = { stamped: true, hashed: true };
const UNRECORDED = { stamped: false, hashed: false };

describe('createSync.cancel: folder by folder', () => {
  it.each([
    ['between two folders', 'Heat (1995)', ['Arrival', 'Collateral']],
    [
      'inside the second one',
      'Ronin (1998)',
      ['Arrival', 'Collateral', 'Heat'],
    ],
  ])(
    'records a folder with its last title, and leaves the rest to the next sync: %s',
    async (_where, heldAt, kept) => {
      const hold = heldCopy(join(heldAt, 'Images', 'poster.png'));
      const box = sandbox(hold.seam);
      const first = listSheeted(box, 'First', [
        ['Arrival', '2016'],
        ['Collateral', '2004'],
      ]);
      const second = listSheeted(box, 'Second', [
        ['Heat', '1995'],
        ['Ronin', '1998'],
      ]);
      await started(box.sync);
      await hold.reached;
      // Its last title is in, and the next folder's still to come.
      expect(recordOf(box, first)).toEqual(RECORDED);

      const stopped = box.sync.cancel();
      hold.release();
      await stopped;

      expect(titlesOf(box.storage)).toEqual(kept);
      expect(recordOf(box, first)).toEqual(RECORDED);
      expect(recordOf(box, second)).toEqual(UNRECORDED);

      const next = await syncOnce(box.sync);

      expect(next).toMatchObject({ added: 4 - kept.length, raised: 0 });
      expect(titlesOf(box.storage)).toEqual([
        'Arrival',
        'Collateral',
        'Heat',
        'Ronin',
      ]);
      expect(filmNamed(box.storage, 'Ronin').director).toBe('Ronin Hand');
      expect(recordOf(box, second)).toEqual(RECORDED);
    }
  );

  it('finishes a folder, its films and its shows, before the next', async () => {
    const hold = heldCopy(join('Heat (1995)', 'Images', 'poster.png'));
    const box = sandbox(hold.seam);
    const first = listShows(box);
    listSheeted(box, 'Second', [['Heat', '1995']]);
    await started(box.sync);
    await hold.reached;

    const stopped = box.sync.cancel();
    hold.release();
    await stopped;

    expect(
      box.storage.getSeriesHome().series.map(({ title }) => title)
    ).toEqual(['Tidewater']);
    expect(titlesOf(box.storage)).toEqual([]);
    expect(
      box.storage
        .libraryFolders()
        .map(({ id, scannedAt }) => [id === first.id, scannedAt !== null])
    ).toEqual([
      [true, true],
      [false, false],
    ]);
  });
});

/** What TMDB knows of the two films, and of one more. */
const FILMS: TmdbScript = {
  searches: {
    Amelie: [tmdbMovieResult(194, 'Amelie', 2001)],
    'Die Hard': [tmdbMovieResult(562, 'Die Hard', 1988)],
    Northwind: [tmdbMovieResult(700, 'Northwind', 1990)],
  },
  movies: [
    tmdbMovieDetail(194, 'Amelie', 2001),
    tmdbMovieDetail(562, 'Die Hard', 1988),
    tmdbMovieDetail(700, 'Northwind', 1990),
  ],
};

/** A box whose key is stored and whose TMDB knows the films. */
function keyedBox(script: TmdbScript = {}, seam?: (real: Media) => Media): Box {
  const box = sandbox(seam, { ...FILMS, ...script });
  box.storage.setTmdbKey(TMDB_KEY);
  return box;
}

/** One bare film, _Northwind_, put in a Library folder. */
function putNorthwind(folder: string): void {
  mkdirSync(join(folder, 'Northwind (1990)'));
  cpSync(FIXTURE_VIDEO, join(folder, 'Northwind (1990)', 'Northwind.mp4'));
}

/** The titles TMDB was asked to find, in order. */
const askedFor = (tmdb: FakeTmdb) =>
  tmdb.searchMovie.mock.calls.map(([, title]) => title);

const filmNamed = (storage: LibraryStorage, title: string) => {
  const film = storage
    .listMovies({ sort: 'a-z' })
    .find((each) => each.title === title);
  if (film === undefined) {
    throw new Error(`${title} is not in the library`);
  }
  return film;
};

/** Waits for the second stage; a run that ends without one fails here. */
async function untilSecond(sync: Sync): Promise<void> {
  await vi.waitFor(() => {
    expect(sync.current()?.phase).toBe('second');
  });
}

describe('createSync: details for what it added', () => {
  it('asks only once the folders are through, and gives each new film its details', async () => {
    const phases: (string | undefined)[] = [];
    const box = keyedBox({
      onCall: ({ method }) => {
        if (method === 'searchMovie' || method === 'movie') {
          phases.push(box.sync.current()?.phase);
        }
      },
    });
    const folder = listFilms(box);
    putNorthwind(folder.path);

    const run = await syncOnce(box.sync);

    expect(filmNamed(box.storage, 'Northwind')).toMatchObject({
      tmdbId: 700,
      synopsis: 'The 1990 Northwind.',
      posterPath: expect.stringMatching(/poster/),
    });
    expect(run).toMatchObject({ added: 3, detailsSkipped: null, raised: 0 });
    // The importer reads nothing online: no title is asked for before it ends.
    expect(phases).toHaveLength(6);
    expect(new Set(phases)).toEqual(new Set(['second']));
  });

  it('never asks for a title held before the run, gap or not', async () => {
    const box = sandbox(undefined, FILMS);
    const folder = listFilms(box);
    await syncOnce(box.sync);
    box.storage.setTmdbKey(TMDB_KEY);
    putNorthwind(folder.path);

    await syncOnce(box.sync);

    expect(askedFor(box.tmdb)).toEqual(['Northwind']);
    expect(filmNamed(box.storage, 'Amelie').tmdbId).toBeNull();
  });

  it('skips a title its sheet filled whole, and overwrites nothing of another', async () => {
    const box = keyedBox();
    const folder = listFilms(box);
    mkdirSync(join(folder.path, '_meta'));
    writeFileSync(
      join(folder.path, '_meta', 'familyflix-library.csv'),
      [
        'Type,Folder,Title,Year,Director,Synopsis,TMDB rating,TMDB id',
        'Movie,Amelie (2001),Amelie,2001,,A shy waitress.,,194',
        'Movie,Die Hard (1988),Die Hard,1988,Our Director,Our synopsis.,5.5,',
      ].join('\n')
    );

    const run = await syncOnce(box.sync);

    expect(filmNamed(box.storage, 'Amelie')).toMatchObject({
      tmdbId: 194,
      synopsis: 'A shy waitress.',
    });
    expect(askedFor(box.tmdb)).toEqual(['Die Hard']);
    expect(box.tmdb.movie.mock.calls.map(([, id]) => id)).toEqual([562]);
    expect(filmNamed(box.storage, 'Die Hard')).toMatchObject({
      tmdbId: 562,
      cast: ['Lead of 562'],
      // The importer read it off the video: 132, never TMDB's 98.
      runtimeMinutes: 132,
      director: 'Our Director',
      synopsis: 'Our synopsis.',
      tmdbScore: 5.5,
    });
    // TMDB's other director and synopsis raise no **Field conflict**.
    expect(run).toMatchObject({ raised: 0, problems: [] });
  });

  it('gives a new show its details, its seasons and episodes with them', async () => {
    const box = keyedBox({
      tvSearches: { Tidewater: [tmdbTvResult(900, 'Tidewater', 2018)] },
      shows: [tmdbTvDetail(900, 'Tidewater', 2018)],
      seasons: {
        900: {
          1: tmdbSeason(
            1,
            [
              {
                episode_number: 1,
                name: 'Low Tide',
                air_date: '2018-09-02',
                still_path: '/still-1.jpg',
                runtime: 45,
              },
            ],
            { poster_path: '/season-1.jpg' }
          ),
        },
      },
    });
    listShows(box);

    const run = await syncOnce(box.sync);

    expect(run).toMatchObject({ added: 1, done: 1, total: 1 });
    const [show] = box.storage.getSeriesHome().series;
    expect(box.storage.getSeries(show.id)).toMatchObject({
      tmdbId: 900,
      synopsis: 'The 2018 Tidewater.',
    });
    const [season] = box.storage.getSeriesDetail(show.id)?.seasons ?? [];
    expect(season.posterPath).toMatch(/S01-poster/);
    expect(season.episodes).toEqual([
      expect.objectContaining({
        title: 'Low Tide',
        airDate: '2018-09-02',
        stillPath: expect.stringMatching(/still/),
      }),
    ]);
  });

  it('counts the titles due afresh, naming the one being fetched', async () => {
    const box = keyedBox();
    listFilms(box);
    const second = box.tmdb.hold('searchMovie', 2);
    await started(box.sync);
    await untilSecond(box.sync);
    await second.reached;

    const during = box.sync.current();

    expect(during).toMatchObject({
      phase: 'second',
      done: 1,
      total: 2,
      added: 2,
      folderId: null,
      finishedAt: null,
      detailsSkipped: null,
    });
    expect(during?.currentItem).toBe(askedFor(box.tmdb)[1]);
    second.release();
    await untilFinished(box.sync);
  });

  it('stops fetching when cancelled, keeping every title added', async () => {
    const box = keyedBox();
    listFilms(box);
    const first = box.tmdb.hold('searchMovie', 1);
    await started(box.sync);
    await untilSecond(box.sync);
    await first.reached;

    let settled = false;
    const stopped = box.sync.cancel().then(() => {
      settled = true;
    });
    expect(box.sync.current()).toMatchObject({
      phase: 'cancelled',
      cancelledIn: 'second',
    });
    await nextLook();
    // An **Ordered shutdown** closes the database next, so it is waited for.
    expect(settled).toBe(false);
    first.release();
    await stopped;

    expect(box.sync.current()?.phase).toBe('cancelled');
    expect(askedFor(box.tmdb)).toHaveLength(1);
    expect(titlesOf(box.storage)).toEqual(['Amelie', 'Die Hard']);
    expect(box.sync.last()).toBeNull();
  });

  it('starts again only once the title in flight has stopped', async () => {
    const box = keyedBox();
    listFilms(box);
    const first = box.tmdb.hold('searchMovie', 1);
    await started(box.sync);
    await untilSecond(box.sync);
    await first.reached;

    const stopped = box.sync.cancel();
    let begun = false;
    const next = box.sync.start({ source: 'folders' }).then((outcome) => {
      begun = true;
      return outcome;
    });
    await nextLook();
    expect(begun).toBe(false);
    expect(box.sync.current()?.phase).toBe('cancelled');
    first.release();
    await stopped;

    expect((await next).kind).toBe('started');
    await untilFinished(box.sync);
  });
});

describe('createSync: details skipped', () => {
  it.each([
    ['no-key', null, {}],
    ['refused-key', TMDB_KEY, { authenticate: 'refused' }],
    ['offline', TMDB_KEY, { authenticate: 'unreachable', reachable: false }],
  ] as const)(
    'says %s from the first stage on, and syncs the folders anyway',
    async (why, key, script) => {
      const hold = heldCopy('poster.png');
      const box = sandbox(hold.seam, { ...FILMS, ...script });
      if (key !== null) {
        box.storage.setTmdbKey(key);
      }
      listFilms(box);
      await started(box.sync);
      await hold.reached;

      await vi.waitFor(() => {
        expect(box.sync.current()).toMatchObject({
          phase: 'first',
          detailsSkipped: why,
        });
      });

      hold.release();
      const seen = await untilFinished(box.sync);
      expect(seen[seen.length - 1]).toMatchObject({
        added: 2,
        detailsSkipped: why,
      });
      expect(titlesOf(box.storage)).toEqual(['Amelie', 'Die Hard']);
      expect(seen.some((run) => run.phase === 'second')).toBe(false);
      expect(askedFor(box.tmdb)).toEqual([]);
    }
  );

  it.each([
    ['unreachable', 'offline'],
    ['refused', 'refused-key'],
  ] as const)(
    'keeps what was fetched when TMDB is %s midway, ending %s',
    async (kind, why) => {
      const box = keyedBox();
      listFilms(box);
      box.tmdb.fail('searchMovie', 2, kind);

      const run = await syncOnce(box.sync);

      expect(run).toMatchObject({ added: 2, detailsSkipped: why });
      const [fetched, lost] = askedFor(box.tmdb);
      expect(filmNamed(box.storage, fetched).synopsis).toMatch(/^The /);
      expect(filmNamed(box.storage, lost).tmdbId).toBeNull();
    }
  );

  it('says nothing once finished when it added no title', async () => {
    const box = sandbox();
    listFilms(box);
    expect((await syncOnce(box.sync)).detailsSkipped).toBe('no-key');

    expect(await syncOnce(box.sync)).toMatchObject({
      added: 0,
      detailsSkipped: null,
    });
  });
});

describe('createSync: nothing due', () => {
  it('says nothing of details with no key, when its sheet filled what it added', async () => {
    const box = sandbox();
    const folder = listFilms(box);
    rmSync(join(folder.path, 'Die Hard (1988)'), { recursive: true });
    mkdirSync(join(folder.path, '_meta'));
    writeFileSync(
      join(folder.path, '_meta', 'familyflix-library.csv'),
      [
        'Type,Folder,Title,Year,Synopsis,TMDB id',
        'Movie,Amelie (2001),Amelie,2001,A shy waitress.,194',
      ].join('\n')
    );

    const run = await syncOnce(box.sync);

    expect(run).toMatchObject({ added: 1, detailsSkipped: null });
  });
});

describe('createSync: a Fetch details beside it', () => {
  it('goes on through the sync, and each keeps its own run and results', async () => {
    const box = sandbox(undefined, FILMS);
    const folder = listFilms(box);
    await syncOnce(box.sync);
    box.storage.setTmdbKey(TMDB_KEY);
    putNorthwind(folder.path);
    const client = fakeTmdb(FILMS);
    const details = box.detailsOver(client);
    const held = client.hold('searchMovie');
    await details.start({
      scope: 'single',
      movieId: filmNamed(box.storage, 'Amelie').id,
      fields: [...ENRICH_FIELDS],
    });
    await held.reached;
    const before = details.current();

    const run = await syncOnce(box.sync);

    expect(askedFor(box.tmdb)).toEqual(['Northwind']);
    expect(filmNamed(box.storage, 'Northwind').tmdbId).toBe(700);
    expect(details.current()).toEqual(before);
    held.release();
    expect(await reviewed(details)).toMatchObject({ id: before?.id, done: 1 });
    expect(filmNamed(box.storage, 'Amelie').tmdbId).toBe(194);
    expect(askedFor(client)).toEqual(['Amelie']);
    expect(box.sync.current()).toEqual(run);
  });
});

/** Puts a video at the top of a Library folder, in no folder of its own. */
const putLoose = (folder: string, name: string) =>
  cpSync(FIXTURE_VIDEO, join(folder, name));

const AMELIE = 'Amelie (2001)';

/**
 * The two films synced, _Amelie_ watched and then its folder gone, and synced
 * again: a review of its one `missing` Problem.
 */
async function missingAmelie(box: Box) {
  const folder = listFilms(box);
  await syncOnce(box.sync);
  const film = filmNamed(box.storage, 'Amelie');
  box.storage.markWatched(film.id);
  renameSync(join(folder.path, AMELIE), join(box.disk, 'aside'));
  const run = await syncOnce(box.sync);
  expect(run.problems.map(({ kind }) => kind)).toEqual(['missing']);
  return { folder, film, problem: run.problems[0] };
}

describe('createSync: the Problems a sync files', () => {
  it('names the folder to make for each loose video, but for one held or left out', async () => {
    const box = sandbox();
    const folder = listFilms(box);
    for (const name of [
      'Heat.mkv',
      'Drive (2011).mp4',
      'Held.mkv',
      'Left out.mkv',
    ]) {
      putLoose(folder.path, name);
    }
    box.storage.addMovie(
      newMovie({
        title: 'Held',
        videoPath: 'Held.mkv',
        videoFolderId: folder.id,
      })
    );
    box.storage.leaveOut([{ folderId: folder.id, videoPath: 'Left out.mkv' }]);

    const run = await syncOnce(box.sync);

    const reason = (name: string) =>
      `This video is loose in ${folder.path}. It needs its own folder, such as ${join(folder.path, name)}. Make one, put the video in it, then sync again. FamilyFlix never moves your files.`;
    expect(run).toMatchObject({ added: 2, raised: 2 });
    expect(
      run.problems
        .map(({ kind, title, reason: why }) => [kind, title, why])
        .sort()
    ).toEqual([
      ['loose', 'Drive (2011).mp4', reason('Drive (2011)')],
      ['loose', 'Heat.mkv', reason('Heat')],
    ]);
  });

  it('files a Title folder it cannot read as failed, and adds the rest', async () => {
    const box = sandbox();
    const folder = listFilms(box);
    failing.dir = join(folder.path, AMELIE);

    const run = await syncOnce(box.sync);

    expect(run).toMatchObject({ added: 1, raised: 1 });
    expect(run.problems).toEqual([
      expect.objectContaining({
        kind: 'failed',
        title: expect.stringContaining('Amelie'),
        reason: expect.stringMatching(/^\S.*\.$/),
      }),
    ]);
  });
});

describe('createSync: the presses on its Problems', () => {
  it('skips a Problem until the next sync finds it still true', async () => {
    const box = sandbox();
    const { folder } = await missingAmelie(box);
    putLoose(folder.path, 'Heat.mkv');
    const { problems } = await syncOnce(box.sync);
    expect(problems).toHaveLength(2);

    const skipped = box.sync.dismiss(problems.map(({ id }) => id));

    expect(skipped).toMatchObject({ raised: 2, problems: [] });
    expect(box.sync.current()).toEqual(skipped);
    expect(box.sync.last()).toEqual(skipped);
    const again = await syncOnce(box.sync);
    expect(again.problems.map(({ kind }) => kind).sort()).toEqual([
      'loose',
      'missing',
    ]);
  });

  it('answers a skip with no run at all with null', () => {
    expect(sandbox().sync.dismiss(['p1'])).toBeNull();
  });

  it('takes out a film whose video is still gone', async () => {
    const box = sandbox();
    const { problem } = await missingAmelie(box);

    expect(box.sync.takeOutMissing(problem.id)).toBe(true);

    expect(titlesOf(box.storage)).toEqual(['Die Hard']);
    expect(box.sync.current()?.problems).toEqual([]);
    expect(box.sync.takeOutMissing(problem.id)).toBe(false);
  });

  it.each<[string, (box: Box, folder: { id: string; path: string }) => void]>([
    [
      'back in its place',
      (box, { path }) => {
        renameSync(join(box.disk, 'aside'), join(path, AMELIE));
      },
    ],
    [
      'back in a folder listed at another place since',
      (box, { id, path }) => {
        const moved = join(box.disk, 'Elsewhere');
        renameSync(path, moved);
        renameSync(join(box.disk, 'aside'), join(moved, AMELIE));
        box.storage.relocateLibraryFolder(id, moved);
      },
    ],
  ])('only drops the row of a film whose video is %s', async (_name, back) => {
    const box = sandbox();
    const { folder, film, problem } = await missingAmelie(box);
    back(box, folder);

    expect(box.sync.takeOutMissing(problem.id)).toBe(true);

    expect(box.storage.getMovie(film.id)).toMatchObject({ watched: true });
    expect(box.sync.current()?.problems).toEqual([]);
  });

  it('takes no film out while its folder cannot be reached', async () => {
    const box = sandbox();
    const { folder, film, problem } = await missingAmelie(box);
    rmSync(folder.path, { recursive: true });

    box.sync.takeOutMissing(problem.id);

    expect(box.storage.getMovie(film.id)).toMatchObject({ watched: true });
  });

  it('moves no file of the maintainer’s, whatever is pressed', async () => {
    const box = sandbox();
    const { folder } = await missingAmelie(box);
    putLoose(folder.path, 'Heat.mkv');
    const { problems } = await syncOnce(box.sync);
    const onDisk = () => readdirSync(box.disk, { recursive: true }).sort();
    const before = onDisk();

    for (const { id, kind } of problems) {
      if (kind === 'missing') {
        box.sync.takeOutMissing(id);
      } else {
        box.sync.dismiss([id]);
      }
    }

    expect(box.sync.current()?.problems).toEqual([]);
    expect(onDisk()).toEqual(before);
  });

  it('fetches no details for a title Import as adds: its run is over', async () => {
    const box = keyedBox();
    listFilms(box);
    const noRow = {
      id: 'p1',
      kind: 'no-row' as const,
      title: 'Northwind (1990)',
      reason: 'Not in the spreadsheet.',
      guess: 'Northwind (1990)',
    };
    // No sync of the folders files a `no-row`, so the importer is scripted to.
    const sync = createSync({
      storage: box.storage,
      importer: {
        ...box.importer,
        scan: (folders, watch) =>
          box.importer.scan(folders, {
            ...watch,
            skipped: (folder) => watch?.skipped(folder),
            reading: (folder, path) => watch?.reading(folder, path),
            counted: (videos) => watch?.counted(videos),
            settled: (videos) => watch?.settled(videos),
            ended: (end) =>
              watch?.ended(end === null ? null : { ...end, problems: [noRow] }),
          }),
        importGuessed: async () => {
          box.storage.addMovie(newMovie({ title: 'Northwind' }));
          return { kind: 'imported' };
        },
      },
      enrichment: box.detailsOver(box.tmdb),
    });
    const asked = (await syncOnce(sync)).added;
    expect(askedFor(box.tmdb)).toHaveLength(asked);

    expect(await sync.importGuessed('p1')).toEqual({ kind: 'imported' });
    await nextLook();

    expect(titlesOf(box.storage)).toContain('Northwind');
    expect(askedFor(box.tmdb)).not.toContain('Northwind');
    expect(sync.current()).toMatchObject({ phase: 'finished', problems: [] });
  });

  it('keeps a Problem whose press is refused, and redraws one in its place', async () => {
    const box = sandbox();
    const { problem } = await missingAmelie(box);
    const redrawn = { ...problem, id: 'p2', kind: 'no-video' as const };
    const answers: ReviewOutcome[] = [
      { kind: 'refused', error: 'That folder is no longer listed.' },
      { kind: 'redrawn', problem: redrawn },
    ];
    const sync = createSync({
      storage: box.storage,
      importer: {
        ...box.importer,
        pick: async () => answers.shift() ?? { kind: 'not-found' },
      },
      enrichment: box.detailsOver(box.tmdb),
    });
    const [listed] = (await syncOnce(sync)).problems;

    expect((await sync.pick(listed.id, 'E:\\Heat')).kind).toBe('refused');
    expect(sync.current()?.problems).toEqual([listed]);

    expect((await sync.pick(listed.id, 'E:\\Heat')).kind).toBe('redrawn');
    expect(sync.current()?.problems).toEqual([redrawn]);
    expect(await sync.pick(listed.id, 'E:\\Heat')).toEqual({
      kind: 'not-found',
    });
  });
});

/** A film TMDB does not know by its folder's name, which holds no year. */
const SUNDIAL = 'Sundial';

/** Puts one bare film in a Library folder, in a Title folder of that name. */
function putFilm(folder: string, name: string): void {
  mkdirSync(join(folder, name));
  cpSync(FIXTURE_VIDEO, join(folder, name, `${name}.mp4`));
}

/** An empty listed Library folder, for the films a test puts in it. */
function listEmpty(box: Box) {
  const path = join(box.disk, 'Bare');
  mkdirSync(path);
  return box.storage.addLibraryFolder(path);
}

/** Two films called _Northwind_, and neither from 1990. */
const TWO_NORTHWINDS: TmdbScript = {
  searches: {
    Northwind: [
      tmdbMovieResult(701, 'Northwind', 1963),
      tmdbMovieResult(702, 'Northwind', 2011),
    ],
  },
  movies: [
    tmdbMovieDetail(701, 'Northwind', 1963),
    tmdbMovieDetail(702, 'Northwind', 2011),
  ],
};

/** One film synced that TMDB could not settle, and the Problem it filed. */
async function unsettled(name: string, script: TmdbScript) {
  const box = keyedBox(script);
  putFilm(listEmpty(box).path, name);
  const run = await syncOnce(box.sync);
  expect(run).toMatchObject({ added: 1, raised: 1 });
  return { box, run, problem: run.problems[0] };
}

const severalNorthwinds = () => unsettled('Northwind (1990)', TWO_NORTHWINDS);
const noSundial = (script: TmdbScript = {}) => unsettled(SUNDIAL, script);

describe('createSync: the matches TMDB could not settle', () => {
  it('files several with a card each, and saves the one picked', async () => {
    const { box, problem } = await severalNorthwinds();
    const film = filmNamed(box.storage, 'Northwind');
    expect(film.tmdbId).toBeNull();
    expect(problem).toMatchObject({
      kind: 'several',
      title: 'Northwind',
      reason: 'Several titles on TMDB match. Pick the right one.',
      movieId: film.id,
      query: 'Northwind',
    });
    expect(problem.matches).toHaveLength(2);
    expect(problem.matches).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tmdbId: 701,
          title: 'Northwind',
          year: 1963,
          genre: 'Drama',
        }),
        expect.objectContaining({ tmdbId: 702, year: 2011 }),
      ])
    );

    expect(await box.sync.pickMatch(problem.id, 702)).toEqual({
      kind: 'picked',
    });

    expect(filmNamed(box.storage, 'Northwind')).toMatchObject({
      id: film.id,
      tmdbId: 702,
      synopsis: 'The 2011 Northwind.',
      posterPath: expect.stringMatching(/poster/),
    });
    expect(box.sync.current()).toMatchObject({ raised: 1, problems: [] });
    expect(box.sync.last()?.problems).toEqual([]);
  });

  it('files a show the same, and saves its details', async () => {
    const box = keyedBox({
      tvSearches: {
        Tidewater: [
          tmdbTvResult(901, 'Tidewater', 1974),
          tmdbTvResult(902, 'Tidewater', 1999),
        ],
      },
      shows: [tmdbTvDetail(902, 'Tidewater', 1999)],
      seasons: { 902: { 1: tmdbSeason(1, []) } },
    });
    listShows(box);
    const { problems } = await syncOnce(box.sync);
    const [show] = box.storage.getSeriesHome().series;
    expect(problems).toEqual([
      expect.objectContaining({ kind: 'several', seriesId: show.id }),
    ]);

    expect(await box.sync.pickMatch(problems[0].id, 902)).toEqual({
      kind: 'picked',
    });

    expect(box.storage.getSeries(show.id)).toMatchObject({
      tmdbId: 902,
      synopsis: 'The 1999 Tidewater.',
    });
    expect(box.sync.current()?.problems).toEqual([]);
  });

  it('files none for no match, and a search that finds one redraws it as several', async () => {
    const { box, problem } = await noSundial();
    expect(problem).toMatchObject({
      kind: 'none',
      title: SUNDIAL,
      reason: 'Nothing on TMDB matches this title.',
      query: SUNDIAL,
    });

    expect(await box.sync.searchMatch(problem.id, 'Northwind')).toMatchObject({
      kind: 'ok',
    });

    const redrawn = box.sync.current()?.problems ?? [];
    expect(redrawn).toEqual([
      expect.objectContaining({
        kind: 'several',
        title: SUNDIAL,
        reason: 'Several titles on TMDB match. Pick the right one.',
        matches: [expect.objectContaining({ tmdbId: 700, year: 1990 })],
      }),
    ]);
    // Found, not saved: the pick is the maintainer's, and names the title.
    expect(filmNamed(box.storage, SUNDIAL).tmdbId).toBeNull();
    await box.sync.pickMatch(redrawn[0].id, 700);
    expect(filmNamed(box.storage, 'Northwind').tmdbId).toBe(700);
  });

  it('keeps a none whose search finds nothing or fails', async () => {
    const { box, problem } = await noSundial();

    expect(await box.sync.searchMatch(problem.id, 'Sun Dial')).toMatchObject({
      kind: 'ok',
    });
    expect(box.sync.current()?.problems).toMatchObject([
      { kind: 'none', title: SUNDIAL },
    ]);

    const [{ id }] = box.sync.current()?.problems ?? [];
    const asked = box.tmdb.searchMovie.mock.calls.length;
    box.tmdb.fail('searchMovie', asked + 1, 'unreachable');
    expect(await box.sync.searchMatch(id, 'Northwind')).toEqual({
      kind: 'unreachable',
    });
    expect(box.sync.current()?.problems).toMatchObject([
      { id, kind: 'none', title: SUNDIAL },
    ]);
  });

  it('keeps a several whose pick TMDB does not answer, writing nothing', async () => {
    const { box, problem } = await severalNorthwinds();
    box.tmdb.fail('movie', 1, 'unreachable');

    expect(await box.sync.pickMatch(problem.id, 702)).toEqual({
      kind: 'unreachable',
    });

    expect(box.sync.current()?.problems).toEqual([problem]);
    expect(filmNamed(box.storage, 'Northwind').tmdbId).toBeNull();
  });

  it('keeps a several whose match TMDB no longer has', async () => {
    const { box, problem } = await severalNorthwinds();
    box.tmdb.fail('movie', 1, 'not-found');

    expect(await box.sync.pickMatch(problem.id, 702)).toEqual({
      kind: 'not-on-tmdb',
    });

    expect(box.sync.current()?.problems).toEqual([problem]);
  });

  it('leaves a skipped title in the library, under No details', async () => {
    const { box, problem } = await noSundial();

    expect(box.sync.dismiss([problem.id])?.problems).toEqual([]);

    expect(box.storage.libraryTitles().movies).toEqual([
      expect.objectContaining({ title: SUNDIAL, details: 'none' }),
    ]);
  });

  it('only drops the row of a title since deleted, picked or searched', async () => {
    const press = {
      pick: (sync: Sync, id: string) => sync.pickMatch(id, 702),
      search: (sync: Sync, id: string) => sync.searchMatch(id, 'Northwind'),
    };
    for (const settle of [press.pick, press.search]) {
      const { box, problem } = await severalNorthwinds();
      box.storage.deleteMovie(filmNamed(box.storage, 'Northwind').id);

      expect(await settle(box.sync, problem.id)).toEqual({ kind: 'not-found' });

      expect(box.sync.current()?.problems).toEqual([]);
      expect(titlesOf(box.storage)).toEqual([]);
    }
  });

  it('settles a match from what the Problem holds, whatever enrichment runs since', async () => {
    const box = keyedBox(TWO_NORTHWINDS);
    putFilm(listEmpty(box).path, 'Northwind (1990)');
    // The one the run used, then one that has never run, as after a restart.
    let live = box.detailsOver(box.tmdb);
    const enrichment = new Proxy(live, {
      get: (_, name) => Reflect.get(live, name) as unknown,
    });
    const { storage, importer } = box;
    const sync = createSync({ storage, importer, enrichment });
    const [problem] = (await syncOnce(sync)).problems;
    live = box.detailsOver(box.tmdb);

    expect(await sync.pickMatch(problem.id, 701)).toEqual({ kind: 'picked' });

    expect(filmNamed(storage, 'Northwind').tmdbId).toBe(701);
    expect(sync.current()?.problems).toEqual([]);
  });
});

/**
 * A listed folder of three films with a row each, the first held already.
 * Every film has a poster, so an import can be held at its copy.
 */
async function sheetOfThree(box: Box) {
  const path = join(box.disk, 'Movies');
  const put = (name: string) => {
    mkdirSync(join(path, name, 'Images'), { recursive: true });
    cpSync(FIXTURE_VIDEO, join(path, name, `${name}.mp4`));
    cpSync(
      join(LIBRARY_FIXTURE, 'root', 'Amelie (2001)', 'Images', 'poster.png'),
      join(path, name, 'Images', 'poster.png')
    );
  };
  put('Arrival (2016)');
  box.storage.addLibraryFolder(path);
  await syncOnce(box.sync);
  put('Heat (1995)');
  put('Ronin (1998)');
  const sheetPath = join(box.disk, 'library.csv');
  writeFileSync(
    sheetPath,
    'Title,Year,Genres\nArrival,2016,Drama\nHeat,1995,Drama\nRonin,1998,Drama\n'
  );
  return sheetPath;
}

describe('createSync: an Import from spreadsheet', () => {
  it('counts the rows as it reads them, then the titles as it adds them', async () => {
    const hold = heldCopy(join('Ronin (1998)', 'Images', 'poster.png'));
    const box = sandbox(hold.seam);
    const sheetPath = await sheetOfThree(box);

    const outcome = await box.sync.start({ source: 'sheet', sheetPath });
    expect(outcome).toMatchObject({
      kind: 'started',
      run: {
        source: 'sheet',
        phase: 'first',
        done: 0,
        sheet: { path: sheetPath, rows: 3 },
      },
    });
    const seen: CurrentSync[] = [];
    const watching = untilFinished(box.sync).then((runs) => seen.push(...runs));
    await hold.reached;
    const adding = box.sync.current();
    hold.release();
    await watching;

    // Arrival is held already: a row read, and no title to add.
    expect(adding).toMatchObject({
      phase: 'second',
      done: 1,
      total: 2,
      currentItem: 'Ronin',
    });
    const reading = seen.filter((run) => run.phase === 'first');
    expect(
      reading.every(({ total, done }) =>
        total === null ? done === 0 : total === 3 && done <= 3
      )
    ).toBe(true);
    expect(seen[seen.length - 1]).toMatchObject({
      phase: 'finished',
      done: 2,
      total: 2,
      added: 2,
      foldersChecked: 1,
      raised: 0,
    });
  });

  it('counts what a folder’s own sheet added first, and a show’s rows with it', async () => {
    const hold = heldCopy(join('Ronin (1998)', 'Images', 'poster.png'));
    const box = sandbox(hold.seam);
    const sheetPath = await sheetOfThree(box);
    const more = join(box.disk, 'More');
    mkdirSync(join(more, '_meta'), { recursive: true });
    writeFileSync(
      join(more, '_meta', 'familyflix-library.csv'),
      'Type,Title,Year,Genres,Folder\nMovie,Thief,1981,Drama,Thief (1981)\n'
    );
    mkdirSync(join(more, 'Thief (1981)'));
    cpSync(FIXTURE_VIDEO, join(more, 'Thief (1981)', 'thief.mp4'));
    box.storage.addLibraryFolder(more);
    writeFileSync(
      sheetPath,
      [
        'Type,Title,Year,Genres,Folder,Season,Episode',
        'Movie,Heat,1995,Drama,Heat (1995),,',
        'Movie,Ronin,1998,Drama,Ronin (1998),,',
        'Series,Gone,2001,Drama,Gone (2001),,',
        'Episode,Pilot,,,Gone (2001),1,1',
        '',
      ].join('\n')
    );

    const outcome = await box.sync.start({ source: 'sheet', sheetPath });
    expect(outcome).toMatchObject({ run: { sheet: { rows: 4 } } });
    const watching = untilFinished(box.sync);
    await hold.reached;
    // Thief, by its own folder's sheet, and Heat; the show has no folder.
    expect(box.sync.current()).toMatchObject({
      phase: 'second',
      done: 2,
      total: 3,
    });
    hold.release();
    const runs = await watching;

    expect(runs[runs.length - 1]).toMatchObject({
      done: 3,
      total: 3,
      added: 3,
      problems: [{ kind: 'no-folder', title: 'Gone' }],
    });
  });

  it('stops where it is, keeps what it added, and reads the same file again', async () => {
    const hold = heldCopy(join('Ronin (1998)', 'Images', 'poster.png'));
    const box = sandbox(hold.seam);
    const sheetPath = await sheetOfThree(box);
    const before = box.sync.last();
    await box.sync.start({ source: 'sheet', sheetPath });
    await hold.reached;

    const stopped = box.sync.cancel();
    hold.release();
    await stopped;

    const cancelled = box.sync.current();
    expect(cancelled).toMatchObject({
      source: 'sheet',
      phase: 'cancelled',
      cancelledIn: 'second',
      sheet: { path: sheetPath },
    });
    expect(titlesOf(box.storage)).toEqual(['Arrival', 'Heat']);
    expect(box.sync.last()).toEqual(before);

    await box.sync.start({ source: 'sheet', sheetPath });
    const runs = await untilFinished(box.sync);
    expect(runs[runs.length - 1]).toMatchObject({ added: 1, raised: 0 });
    expect(titlesOf(box.storage)).toEqual(['Arrival', 'Heat', 'Ronin']);
  });

  it('reads a backup as it was written, linking its videos where they lie', async () => {
    const box = sandbox();
    const folder = listFilms(box);

    const outcome = await box.sync.start({
      source: 'sheet',
      sheetPath: join(LIBRARY_FIXTURE, 'library.csv'),
    });
    expect(outcome.kind).toBe('started');
    await untilFinished(box.sync);

    const films = box.storage.listMovies({ sort: 'a-z' });
    expect(
      films.map(({ title, watched, videoFolderId }) => ({
        title,
        watched,
        videoFolderId,
      }))
    ).toEqual([
      { title: 'Amélie', watched: false, videoFolderId: folder.id },
      { title: 'Die Hard', watched: true, videoFolderId: folder.id },
    ]);
  });
});

// Phase 17 (issue #929): a **Fetch details** beside a sync that is asking TMDB
// itself, and beside a review that waits.
describe('createSync: a Fetch details started beside it', () => {
  const detailsOf = (id: string) => ({
    scope: 'picked' as const,
    movieIds: [id],
    seriesIds: [],
    fields: [...ENRICH_FIELDS],
  });

  it('is started and stopped while the sync fetches its own, which goes on', async () => {
    const box = sandbox(undefined, FILMS);
    const folder = listFilms(box);
    await syncOnce(box.sync);
    box.storage.setTmdbKey(TMDB_KEY);
    putNorthwind(folder.path);
    const ours = box.tmdb.hold('searchMovie');
    await started(box.sync);
    await ours.reached;
    const before = box.sync.current();
    const client = fakeTmdb(FILMS);
    const theirs = client.hold('searchMovie');
    const details = box.detailsOver(client);

    const outcome = await details.start(
      detailsOf(filmNamed(box.storage, 'Amelie').id)
    );
    await theirs.reached;
    expect(outcome).toMatchObject({ kind: 'started' });
    details.cancel();
    theirs.release();

    expect(before).toMatchObject({ phase: 'second' });
    expect(box.sync.current()).toEqual(before);
    ours.release();
    const seen = await untilFinished(box.sync);
    expect(seen[seen.length - 1]).toMatchObject({ added: 1, raised: 0 });
    expect(filmNamed(box.storage, 'Northwind').tmdbId).toBe(700);
  });

  it('leaves a waiting review as it was, each keeping its own question', async () => {
    const { box, run, problem } = await severalNorthwinds();
    const film = filmNamed(box.storage, 'Northwind');
    const details = box.detailsOver(fakeTmdb(TWO_NORTHWINDS));

    await details.start(detailsOf(film.id));
    const asked = await reviewed(details);

    expect(asked.decisions).toHaveLength(1);
    expect(box.sync.current()).toEqual(run);
    expect(box.sync.last()).toEqual(run);
    expect(await box.sync.pickMatch(problem.id, 702)).toEqual({
      kind: 'picked',
    });
    expect(filmNamed(box.storage, 'Northwind').tmdbId).toBe(702);
    expect(details.current()).toEqual(asked);
  });
});
