// @vitest-environment node
//
// 94, Library sync, Phase 8 (issue #919): the **Last sync** is kept.
//
// `last_sync` holds one row: the last finished run and what its **Problems**
// need to be settled. A restart is the real one here: the library is closed
// and opened again from its file, under a new importer, a new enrichment, a
// new sheet writer and a new `createSync`, none of which has seen the run. The
// presses must work from the row alone, there as after any run that replaced
// the importer's own.
//
// Phase 9 (issue #920): a cancelled run is never stored, and one the app was
// closed on leaves no cancelled face behind.
//
// Phase 12 (issue #924): an Import from spreadsheet is a Last sync as well, its
// own kinds of Problem and the folders' settled after a restart too.
//
// The runs are real, over sandboxed Library folders; TMDB is scripted.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSync, type Sync } from './createSync';
import { openDatabase } from '../../db';
import { createEnrichment } from '../../enrichment/createEnrichment/createEnrichment';
import {
  createImporter,
  type Importer,
} from '../../import-export/createImporter/createImporter';
import {
  createLibrarySheet,
  LIBRARY_SHEET,
  type LibrarySheet,
} from '../../import-export/createLibrarySheet/createLibrarySheet';
import { createSqliteStorage, type LibraryStorage } from '../../library';
import { sheetHashOf } from '../../import-export/sheetHashOf/sheetHashOf';
import { createMedia, type Media } from '../../media/createMedia/createMedia';
import { createPlayback } from '../../playback/createPlayback/createPlayback';
import { orderedShutdown } from '../../shell/orderedShutdown/orderedShutdown';
import {
  fakeTmdb,
  type FakeTmdb,
  TMDB_KEY,
  tmdbMovieDetail,
  tmdbMovieResult,
} from '../../test-support/fakeTmdb/fakeTmdb';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import { FIXTURE_VIDEO } from '../../test-support/fixtureVideo/fixtureVideo';
import {
  closeTracked,
  track,
} from '../../test-support/freshStorage/freshStorage';
import { heldCopy } from '../../test-support/heldCopy/heldCopy';
import { idleFrameFill } from '../../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../../test-support/idleLayoutFill/idleLayoutFill';
import {
  LIBRARY_FIXTURE,
  libraryFixture,
} from '../../test-support/libraryFixture/libraryFixture';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import type { CurrentSync, SyncProblem } from '@/types';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

/** FamilyFlix as one start of it composes it, over the files under `dir`. */
interface World {
  dir: string;
  storage: LibraryStorage;
  importer: Importer;
  writer: LibrarySheet;
  tmdb: FakeTmdb;
  sync: Sync;
}

type Seam = (real: Media) => Media;

/** Two films called _Northwind_, and neither from 1990. */
const TMDB = {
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

function open(dir: string, seam: Seam = (real) => real): World {
  const mediaPath = join(dir, 'media');
  mkdirSync(mediaPath, { recursive: true });
  const storage = track(createSqliteStorage(join(dir, 'familyflix.db')));
  const media = seam(createMedia(mediaPath, unfittedArt()));
  const playback = createPlayback(
    mediaPath,
    fixedSlot(null),
    (id) =>
      storage.libraryFolders().find((folder) => folder.id === id)?.path ?? null
  );
  const layoutFill = idleLayoutFill();
  const writer = createLibrarySheet({ storage });
  storage.onChange((folderIds) => writer.touch(folderIds));
  const importer = createImporter({
    storage,
    media,
    playback,
    librarySheet: writer,
    layoutFill,
    frameFill: idleFrameFill(),
  });
  const tmdb = fakeTmdb(TMDB);
  const enrichment = createEnrichment({
    storage,
    client: tmdb,
    media,
    playback,
    layoutFill,
  });
  const sync = createSync({ storage, importer, enrichment });
  return { dir, storage, importer, writer, tmdb, sync };
}

const freshWorld = (seam?: Seam) => open(sandboxRoot('familyflix-last-'), seam);

/** FamilyFlix closed and opened again over the same library. */
function restarted({ dir, storage }: World): World {
  storage.close();
  return open(dir);
}

/**
 * The **Ordered shutdown** over a world, but for its server and what stops
 * nothing here; its database is closed by the next start.
 */
async function quit({ sync, importer, writer }: World): Promise<void> {
  const stop = () => Promise.resolve();
  await orderedShutdown({
    sync,
    importer,
    enrichment: { cancel: () => undefined },
    qualitySweep: { stop },
    artSweep: { stop },
    clipSweep: { stop },
    layoutFill: { flush: stop },
    librarySheet: writer,
    server: createServer(),
    closeDatabase: () => undefined,
    exit: () => undefined,
  });
}

/** A listed Library folder, empty as yet. */
function listFolder({ dir, storage }: World, name = 'Movies') {
  const path = join(dir, name);
  mkdirSync(path);
  return storage.addLibraryFolder(path);
}

/** Puts a video at a path under a folder. */
function put(folder: string, ...path: string[]): string {
  const video = join(folder, ...path);
  mkdirSync(join(video, '..'), { recursive: true });
  cpSync(FIXTURE_VIDEO, video);
  return video;
}

const putFilm = (folder: string, name: string) =>
  put(folder, name, `${name}.mp4`);

async function finished(sync: Sync): Promise<CurrentSync> {
  return vi.waitFor(
    () => {
      const run = sync.current();
      if (run?.phase !== 'finished') {
        throw new Error('the sync never finished');
      }
      return run;
    },
    { timeout: 4_000, interval: 2 }
  );
}

/** One whole sync, answered as it finished. */
async function syncOnce(sync: Sync): Promise<CurrentSync> {
  expect((await sync.start({ source: 'folders' })).kind).toBe('started');
  return finished(sync);
}

const lastOf = ({ sync }: World): CurrentSync => {
  const run = sync.last();
  if (run === null) {
    throw new Error('there is no Last sync');
  }
  return run;
};

/** The one Problem of a kind the Last sync lists. */
function problemOf(world: World, kind: SyncProblem['kind']): SyncProblem {
  const found = lastOf(world).problems.filter((each) => each.kind === kind);
  expect(found).toHaveLength(1);
  return found[0];
}

const filmsOf = ({ storage }: World) =>
  storage.listMovies({ sort: 'a-z' }).map(({ title }) => title);

const showsOf = ({ storage }: World) =>
  storage.getSeriesHome().series.map(({ title }) => title);

function filmNamed({ storage }: World, title: string) {
  const film = storage
    .listMovies({ sort: 'a-z' })
    .find((each) => each.title === title);
  if (film === undefined) {
    throw new Error(`${title} is not in the library`);
  }
  return film;
}

/** How many rows `last_sync` holds, asked of the file itself. */
function storedRows({ dir }: World): number {
  const db = openDatabase(join(dir, 'familyflix.db'));
  try {
    return db.prepare('SELECT * FROM last_sync').all().length;
  } finally {
    db.close();
  }
}

const sheetOf = (folder: { path: string }) => join(folder.path, LIBRARY_SHEET);

const textOf = (folder: { path: string }) =>
  readFileSync(sheetOf(folder), 'utf8');

/**
 * Gives each film a director here, then puts another on its folder's sheet, as
 * another PC would: the next sync files a `differs` for each. Answers the
 * sheet as it was left.
 */
async function directorsDiffer(
  world: World,
  folder: { path: string },
  titles: string[]
): Promise<string> {
  for (const title of titles) {
    world.storage.updateMovie(filmNamed(world, title).id, {
      director: 'Our Hand',
    });
  }
  // Whatever run is still in review lets the sheet go.
  await world.importer.cancel();
  await world.writer.flush();
  const ours = textOf(folder);
  const theirs = ours.split('Our Hand').join('Another Hand');
  expect(theirs).not.toBe(ours);
  writeFileSync(sheetOf(folder), theirs);
  return theirs;
}

const CUT = ['Two Cuts (1994)', 'Cut A.mp4'];
const BONUS = ['Lighthouse Keepers (2019)', 'Season 01', 'Bonus One.mp4'];

/**
 * A folder whose next run finds a Problem of each kind a press settles: a film
 * and a show gone, a film of two videos, a show whose video has no number, a
 * sheet that differs, a loose video, and a film TMDB answers with two.
 */
async function troubledFolder(seam?: Seam) {
  const world = freshWorld(seam);
  const folder = listFolder(world);
  for (const name of ['Heat (1995)', 'Ronin (1998)']) {
    putFilm(folder.path, name);
  }
  put(folder.path, 'Tidewater (2018)', 'Season 01', 'Tidewater S01E01.mp4');
  await syncOnce(world.sync);
  await directorsDiffer(world, folder, ['Heat']);

  for (const gone of ['Ronin (1998)', 'Tidewater (2018)']) {
    renameSync(join(folder.path, gone), join(world.dir, gone));
  }
  put(folder.path, ...CUT);
  put(folder.path, CUT[0], 'Cut B.mp4');
  put(folder.path, ...BONUS);
  put(folder.path, 'Loose.mp4');
  putFilm(folder.path, 'Northwind (1990)');
  world.storage.setTmdbKey(TMDB_KEY);
  return { world, folder };
}

/** That folder synced, each of its Problems filed. */
async function fullReview(seam?: Seam) {
  const { world, folder } = await troubledFolder(seam);
  const run = await syncOnce(world.sync);
  expect(run.problems.map(({ kind }) => kind).sort()).toEqual([
    'differs',
    'loose',
    'missing',
    'missing',
    'no-video',
    'several',
    'unplaced',
  ]);
  return { world, folder, run };
}

const missing = (world: World, of: 'movieId' | 'seriesId'): string =>
  lastOf(world).problems.find(
    (each) => each.kind === 'missing' && each[of] !== undefined
  )?.id ?? '';

/** Each press, and what it leaves behind once it has worked. */
const PRESSES: Record<
  string,
  (world: World, folder: { path: string }) => Promise<string>
> = {
  'Take out of library, a film': async (world) => {
    const id = missing(world, 'movieId');
    expect(world.sync.takeOutMissing(id)).toBe(true);
    expect(filmsOf(world)).not.toContain('Ronin');
    return id;
  },
  'Take out of library, a show': async (world) => {
    const id = missing(world, 'seriesId');
    expect(world.sync.takeOutMissing(id)).toBe(true);
    expect(showsOf(world)).not.toContain('Tidewater');
    return id;
  },
  'Apply choices': async (world) => {
    const { id } = problemOf(world, 'differs');
    expect(world.sync.apply(id, { director: 'sheet' })).toBe(true);
    const heat = filmNamed(world, 'Heat');
    expect(world.storage.getMovie(heat.id)?.director).toBe('Another Hand');
    return id;
  },
  'Resolve, a film': async (world, folder) => {
    const { id } = problemOf(world, 'no-video');
    const video = join(folder.path, ...CUT);
    expect(world.sync.problem(id)).toMatchObject({
      id,
      row: { title: 'Two Cuts' },
      folder: join(folder.path, CUT[0]),
      files: { videos: [video, join(folder.path, CUT[0], 'Cut B.mp4')] },
    });
    await world.sync.resolve(id, {
      title: 'Two Cuts',
      year: 1994,
      director: null,
      synopsis: null,
      rating: null,
      cast: [],
      genres: [],
      video: { found: video },
      poster: null,
      backdrop: null,
      subtitles: [],
    });
    expect(filmsOf(world)).toContain('Two Cuts');
    return id;
  },
  'Resolve, a show': async (world, folder) => {
    const { id } = problemOf(world, 'unplaced');
    const video = join(folder.path, ...BONUS);
    expect(world.sync.problem(id)?.files.videos).toEqual([video]);
    await world.sync.resolveSeries(id, {
      title: 'Lighthouse Keepers',
      year: 2019,
      cast: [],
      genres: [],
      poster: null,
      backdrop: null,
      episodes: [
        { season: 1, number: 1, video: { found: video }, subtitles: [] },
      ],
    });
    expect(showsOf(world)).toContain('Lighthouse Keepers');
    return id;
  },
  'a match of TMDB’s': async (world) => {
    const { id, matches } = problemOf(world, 'several');
    expect(matches).toHaveLength(2);
    expect(await world.sync.pickMatch(id, 702)).toEqual({ kind: 'picked' });
    expect(filmNamed(world, 'Northwind').tmdbId).toBe(702);
    return id;
  },
  'Search, on TMDB’s': async (world) => {
    const { id } = problemOf(world, 'several');
    expect(await world.sync.searchMatch(id, 'Nothing like it')).toMatchObject({
      kind: 'ok',
      problem: { id, kind: 'none', query: 'Nothing like it' },
    });
    expect(problemOf(world, 'none').id).toBe(id);
    world.sync.dismiss([id]);
    return id;
  },
};

describe('createSync: the Last sync, kept', () => {
  it('is one row, read again at start, that each Problem settled shortens', async () => {
    const { world, run } = await fullReview();
    expect(storedRows(world)).toBe(1);

    const again = restarted(world);

    expect(again.sync.last()).toEqual(run);
    expect(again.sync.current()).toBeNull();

    const { id } = problemOf(again, 'loose');
    again.sync.dismiss([id]);
    const third = restarted(again);

    expect(third.sync.last()).toEqual({
      ...run,
      problems: run.problems.filter((problem) => problem.id !== id),
    });
    expect(storedRows(third)).toBe(1);
  });

  it('gives way to the next finished run, never to a cancelled one', async () => {
    const hold = heldCopy('poster.png');
    const world = freshWorld(hold.seam);
    putFilm(listFolder(world).path, 'Heat (1995)');
    const first = await syncOnce(world.sync);
    world.storage.addLibraryFolder(libraryFixture(world.dir).root);

    await world.sync.start({ source: 'folders' });
    await hold.reached;
    const cancelled = world.sync.cancel();
    hold.release();
    await cancelled;
    const again = restarted(world);
    expect(again.sync.last()).toEqual(first);

    const next = await syncOnce(again.sync);
    expect(next.id).not.toBe(first.id);
    expect(storedRows(again)).toBe(1);
    expect(restarted(again).sync.last()).toEqual(next);
  });

  it('is erased by a Factory reset', async () => {
    const world = freshWorld();
    putFilm(listFolder(world).path, 'Heat (1995)');
    await syncOnce(world.sync);
    expect(storedRows(world)).toBe(1);

    world.storage.reset();

    expect(storedRows(world)).toBe(0);
    expect(restarted(world).sync.last()).toBeNull();
  });
});

/** A film whose poster an import can be held at. */
function putPostered(folder: string, name: string): void {
  putFilm(folder, name);
  cpSync(
    join(LIBRARY_FIXTURE, 'root', 'Amelie (2001)', 'Images', 'poster.png'),
    join(folder, name, 'Images', 'poster.png')
  );
}

describe('createSync: a run that never finished', () => {
  it('leaves the last review as it was, pressed as ever, after a restart too', async () => {
    const hold = heldCopy('poster.png');
    const { world, folder, run } = await fullReview(hold.seam);
    putPostered(folder.path, 'Sundial (1977)');
    await world.sync.start({ source: 'folders' });
    await hold.reached;
    const cancelled = world.sync.cancel();
    hold.release();
    await cancelled;

    expect(world.sync.current()).toMatchObject({
      phase: 'cancelled',
      cancelledIn: 'first',
    });
    expect(world.sync.last()).toEqual(run);
    expect(world.sync.takeOutMissing(missing(world, 'movieId'))).toBe(true);
    // The press is the review's: the cancelled run stands beside it.
    expect(world.sync.current()?.phase).toBe('cancelled');
    const left = lastOf(world);
    expect(left.problems).toHaveLength(run.problems.length - 1);

    const again = restarted(world);
    expect(again.sync.current()).toBeNull();
    expect(again.sync.last()).toEqual(left);
  });

  it('keeps what it added when the app is closed on it, with no run to show', async () => {
    const hold = heldCopy('poster.png');
    const world = freshWorld(hold.seam);
    putFilm(listFolder(world).path, 'Heat (1995)');
    const finishedRun = await syncOnce(world.sync);
    const through = listFolder(world, 'Through');
    putFilm(through.path, 'Ronin (1998)');
    const cut = listFolder(world, 'Cut short');
    putPostered(cut.path, 'Sundial (1977)');
    await world.sync.start({ source: 'folders' });
    await hold.reached;

    const quitting = quit(world);
    hold.release();
    await quitting;
    const again = restarted(world);

    expect(again.sync.current()).toBeNull();
    expect(again.sync.last()).toEqual(finishedRun);
    expect(filmsOf(again)).toEqual(['Heat', 'Ronin']);
    const stamps = new Map(
      again.storage.libraryFolders().map(({ id, scannedAt }) => [id, scannedAt])
    );
    expect(stamps.get(through.id)).not.toBeNull();
    expect(stamps.get(cut.id)).toBeNull();
  });
});

describe('createSync: a run cancelled after a folder whose sheet differs', () => {
  it.each([
    ['in a later folder', 'first'],
    ['fetching details, the folders through', 'second'],
  ] as const)(
    'leaves the sheet as another PC wrote it, and the next sync asks again: %s',
    async (_where, stage) => {
      const copy = heldCopy('poster.png');
      const world = freshWorld(stage === 'first' ? copy.seam : undefined);
      const folder = listFolder(world);
      putFilm(folder.path, 'Heat (1995)');
      await syncOnce(world.sync);
      await directorsDiffer(world, folder, ['Heat']);
      const theirs = readFileSync(sheetOf(folder));
      // The folder's last title, which would stamp it but for the difference.
      putFilm(folder.path, 'Ronin (1998)');
      const later = listFolder(world, 'Later');
      putPostered(later.path, 'Sundial (1977)');
      const recordOf = ({ id }: { id: string }) => ({
        scannedAt: world.storage.libraryFolders().find((at) => at.id === id)
          ?.scannedAt,
        hash: world.storage.sheetHash(id),
      });
      const before = recordOf(folder);
      expect(before.hash).not.toBe(sheetHashOf(theirs));
      world.storage.setTmdbKey(TMDB_KEY);
      const hold = stage === 'first' ? copy : world.tmdb.hold('searchMovie');
      await world.sync.start({ source: 'folders' });
      await hold.reached;
      expect(filmsOf(world)).toContain('Ronin');
      expect(recordOf(folder)).toEqual(before);

      const cancelled = world.sync.cancel();
      hold.release();
      await cancelled;
      expect(world.sync.current()).toMatchObject({
        phase: 'cancelled',
        cancelledIn: stage,
      });
      // Touched again too, so the writer has every reason to write it.
      world.storage.setFavorite(filmNamed(world, 'Heat').id, true);
      await world.writer.flush();

      expect(readFileSync(sheetOf(folder)).equals(theirs)).toBe(true);
      expect(recordOf(folder)).toEqual(before);
      // Only the folder that differs waits for the run's end.
      expect(recordOf(later).scannedAt === null).toBe(stage === 'first');

      const next = await syncOnce(world.sync);

      expect(next.problems).toContainEqual(
        expect.objectContaining({
          kind: 'differs',
          movieId: filmNamed(world, 'Heat').id,
        })
      );
      expect(recordOf(folder).hash).toBe(sheetHashOf(theirs));
      expect(recordOf(folder).scannedAt).not.toBe(before.scannedAt);
    }
  );
});

describe('createSync: the presses on a Last sync the importer never ran', () => {
  it.each(Object.entries(PRESSES))(
    'settles after a restart: %s',
    async (_name, press) => {
      const { world, folder, run } = await fullReview();
      const again = restarted(world);

      const id = await press(again, folder);

      const left = run.problems.filter((problem) => problem.id !== id);
      expect(lastOf(again).problems).toEqual(left);
      expect(lastOf(restarted(again)).problems).toEqual(left);
    }
  );

  it.each<[string, (world: World, release: () => void) => Promise<void>]>([
    [
      'a later sync was cancelled',
      async ({ sync, storage, dir }, release) => {
        storage.addLibraryFolder(libraryFixture(dir).root);
        await sync.start({ source: 'folders' });
        const cancelled = sync.cancel();
        release();
        await cancelled;
      },
    ],
    [
      'an old scan took the importer',
      async ({ importer, storage }) => {
        await importer.scan(storage.libraryFolders(), false, 'link');
        await vi.waitFor(() =>
          expect(importer.current()?.phase).toBe('review')
        );
      },
    ],
  ])('settles every one once %s', async (_name, replace) => {
    const hold = heldCopy('poster.png');
    const { world, folder } = await fullReview(hold.seam);
    await replace(world, hold.release);

    for (const press of Object.values(PRESSES).slice(0, 6)) {
      await press(world, folder);
    }

    expect(lastOf(world).problems.map(({ kind }) => kind)).toEqual(['loose']);
  });

  // No sync of the folders files an `ambiguous` or a `no-row`: a sheet does.
  // So the importer's sheet run is given the watch a sync gives its scan.
  it('settles a folder pick and an Import as after a restart', async () => {
    const world = freshWorld();
    const { root, sheet } = libraryFixture(world.dir);
    world.storage.addLibraryFolder(root);
    const more = listFolder(world, 'More');
    putFilm(more.path, 'Die Hard (1988)');
    putFilm(more.path, 'Harbor Lights (2003)');
    const sync = createSync({
      storage: world.storage,
      importer: {
        ...world.importer,
        scan: (_folders, enrich, mode, watch) =>
          world.importer.start(sheet, enrich, mode, watch),
      },
      enrichment: createEnrichment({
        storage: world.storage,
        client: fakeTmdb({}),
        media: createMedia(join(world.dir, 'media'), unfittedArt()),
        playback: createPlayback(
          join(world.dir, 'media'),
          fixedSlot(null),
          () => null
        ),
        layoutFill: idleLayoutFill(),
      }),
    });
    await syncOnce(sync);
    const again = restarted(world);
    expect(filmsOf(again)).not.toContain('Die Hard');

    const picked = await again.sync.pick(
      problemOf(again, 'ambiguous').id,
      join(more.path, 'Die Hard (1988)')
    );
    const guessed = await again.sync.importGuessed(
      problemOf(again, 'no-row').id
    );

    expect([picked.kind, guessed.kind]).toEqual(['imported', 'imported']);
    expect(filmsOf(again)).toEqual(
      expect.arrayContaining(['Die Hard', 'Harbor Lights'])
    );
    expect(lastOf(again).problems).toEqual([]);
  });
});

describe('createSync: a quit while a match of the review is being saved', () => {
  it('stops it, writing nothing and keeping its Problem', async () => {
    const { world, run } = await fullReview();
    const { id } = problemOf(world, 'several');
    const asked = world.tmdb.hold('movie');
    const pick = world.sync.pickMatch(id, 702);
    await asked.reached;

    const quitting = quit(world);
    expect(world.tmdb.movie.mock.lastCall?.[2]?.aborted).toBe(true);
    // Answered all the same: the answer came too late to be wanted.
    asked.release();
    expect(await pick).toEqual({ kind: 'not-found' });
    await quitting;

    const again = restarted(world);
    expect(filmNamed(again, 'Northwind').tmdbId).toBeNull();
    expect(again.sync.last()).toEqual(run);
  });
});

describe('createSync: a Problem still true after the next run', () => {
  it('keeps its id, and one put right is gone', async () => {
    const world = freshWorld();
    const folder = listFolder(world);
    putFilm(folder.path, 'Heat (1995)');
    await syncOnce(world.sync);
    renameSync(join(folder.path, 'Heat (1995)'), join(world.dir, 'aside'));
    put(folder.path, ...CUT);
    put(folder.path, CUT[0], 'Cut B.mp4');
    put(folder.path, ...BONUS);
    put(folder.path, 'Loose one.mp4');
    put(folder.path, 'Loose two.mp4');
    const before = (await syncOnce(world.sync)).problems;
    expect(new Set(before.map(({ id }) => id)).size).toBe(5);
    const loose = before.find(({ title }) => title === 'Loose two.mp4');

    renameSync(
      join(folder.path, 'Loose two.mp4'),
      join(world.dir, 'Loose two.mp4')
    );
    // The ids hold across a restart as well: nothing in memory makes them.
    const again = restarted(world);
    const after = (await syncOnce(again.sync)).problems;

    expect(after.map(({ id }) => id).sort()).toEqual(
      before
        .filter((problem) => problem !== loose)
        .map(({ id }) => id)
        .sort()
    );
    expect(again.sync.problem(loose?.id ?? '')).toBeNull();
  });
});

describe('createSync: the Library sheet of a folder that differs', () => {
  /** Two films that differ in one folder, and a new film in another. */
  async function heldSheet() {
    const world = freshWorld();
    const differs = listFolder(world);
    putFilm(differs.path, 'Heat (1995)');
    putFilm(differs.path, 'Ronin (1998)');
    await syncOnce(world.sync);
    const theirs = await directorsDiffer(world, differs, ['Heat', 'Ronin']);
    const other = listFolder(world, 'More');
    putFilm(other.path, 'Sundial (1980)');
    const { problems } = await syncOnce(world.sync);
    expect(problems.map(({ kind }) => kind)).toEqual(['differs', 'differs']);
    await world.writer.flush();
    return { world, differs, other, theirs, problems };
  }

  it('is held alone, until its last one settles', async () => {
    const { world, differs, other, theirs, problems } = await heldSheet();

    expect(existsSync(sheetOf(other))).toBe(true);
    expect(textOf(other)).toContain('Sundial');
    expect(textOf(differs)).toBe(theirs);

    world.sync.apply(problems[0].id, { director: 'mine' });
    await world.writer.flush();
    expect(textOf(differs)).toBe(theirs);

    world.sync.dismiss([problems[1].id]);
    await world.writer.flush();
    expect(textOf(differs)).toContain('Our Hand');
    expect(textOf(differs)).not.toContain('Another Hand');
  });

  it('is let go and written as the app quits, its Problems kept', async () => {
    const { world, differs, problems } = await heldSheet();

    await quit(world);

    expect(textOf(differs)).toContain('Our Hand');
    expect(textOf(differs)).not.toContain('Another Hand');
    const again = restarted(world);
    expect(lastOf(again).problems).toEqual(problems);
    again.sync.apply(problems[0].id, { director: 'sheet' });
    await again.writer.flush();
    expect(textOf(differs)).toContain('Another Hand');
  });

  it.each<[string, (world: World, folder: { path: string }) => Promise<World>]>(
    [
      [
        'the next run, once it finds nothing that differs',
        async (world, folder) => {
          writeFileSync(
            sheetOf(folder),
            textOf(folder).split('Another Hand').join('Our Hand')
          );
          expect((await syncOnce(world.sync)).problems).toEqual([]);
          return world;
        },
      ],
      ['a restart', async (world) => restarted(world)],
    ]
  )('is let go by %s', async (_name, letGo) => {
    const { world, differs, other } = await heldSheet();
    expect(existsSync(sheetOf(other))).toBe(true);

    const now = await letGo(world, differs);
    now.storage.updateMovie(filmNamed(now, 'Heat').id, { director: 'Mann' });
    await now.writer.flush();

    expect(textOf(differs)).toContain('Mann');
  });
});

/**
 * The same folder read by an Import from spreadsheet, beside two more: a film
 * in both of them, one with no row, and a row with no folder anywhere.
 */
async function sheetReview() {
  const { world, folder } = await troubledFolder();
  const one = listFolder(world, 'One');
  const two = listFolder(world, 'Two');
  const twin = putFilm(one.path, 'Twin Rivers (2000)');
  putFilm(two.path, 'Twin Rivers (2000)');
  putFilm(one.path, 'Harbor Lights (2003)');
  const sheetPath = join(world.dir, 'library.csv');
  writeFileSync(
    sheetPath,
    'Title,Year,Genres\nTwin Rivers,2000,Drama\nNowhere Fast,1984,Drama\n'
  );
  const outcome = await world.sync.start({ source: 'sheet', sheetPath });
  expect(outcome.kind).toBe('started');
  const run = await finished(world.sync);
  return { world, folder, run, sheetPath, twin: join(twin, '..') };
}

describe('createSync: an Import from spreadsheet, kept', () => {
  it('is the Last sync, with the spreadsheet’s kinds and the folders’ own, after a restart too', async () => {
    const { world, run, sheetPath } = await sheetReview();

    expect(run).toMatchObject({
      source: 'sheet',
      sheet: { path: sheetPath, rows: 2 },
      raised: run.problems.length,
    });
    expect(run.problems.map(({ kind }) => kind).sort()).toEqual([
      'ambiguous',
      'differs',
      'loose',
      'missing',
      'missing',
      'no-folder',
      'no-row',
      'no-video',
      'unplaced',
    ]);
    expect(lastOf(world)).toEqual(run);
    expect(lastOf(restarted(world))).toEqual(run);
  });

  it('asks TMDB nothing, key or not, and says nothing of details', async () => {
    const { world, run } = await sheetReview();

    // Added by this run, with a Sync gap: a sync would have asked.
    expect(filmsOf(world)).toContain('Northwind');
    expect(world.tmdb.calls).toEqual([]);
    expect(run.detailsSkipped).toBeNull();
  });

  it('settles every kind after a restart', async () => {
    const { world, folder, twin } = await sheetReview();
    const again = restarted(world);

    for (const press of Object.values(PRESSES).slice(0, 5)) {
      await press(again, folder);
    }
    const picked = await again.sync.pick(
      problemOf(again, 'ambiguous').id,
      twin
    );
    const guessed = await again.sync.importGuessed(
      problemOf(again, 'no-row').id
    );
    const { id } = problemOf(again, 'no-folder');
    expect(again.sync.problem(id)).toMatchObject({
      row: { title: 'Nowhere Fast', year: 1984 },
    });
    const late = putFilm(folder.path, 'Nowhere Fast (1984)');
    await again.sync.resolve(id, {
      title: 'Nowhere Fast',
      year: 1984,
      director: null,
      synopsis: null,
      rating: null,
      cast: [],
      genres: ['Drama'],
      video: { found: late },
      poster: null,
      backdrop: null,
      subtitles: [],
    });

    expect([picked.kind, guessed.kind]).toEqual(['imported', 'imported']);
    expect(filmsOf(again)).toEqual(
      expect.arrayContaining(['Twin Rivers', 'Harbor Lights', 'Nowhere Fast'])
    );
    const left = ['loose'];
    expect(lastOf(again).problems.map(({ kind }) => kind)).toEqual(left);
    expect(lastOf(restarted(again)).problems.map(({ kind }) => kind)).toEqual(
      left
    );
  });
});
