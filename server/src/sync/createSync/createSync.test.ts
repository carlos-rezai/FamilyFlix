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
// The runs are real: the film fixture and small shows in sandboxed Library
// folders, a real library, a real importer, a real `Media`.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { createSync, type Sync } from './createSync';
import {
  createImporter,
  type Importer,
} from '../../import-export/createImporter/createImporter';
import type { LibraryStorage } from '../../library';
import { createMedia, type Media } from '../../media/createMedia/createMedia';
import { createPlayback } from '../../playback/createPlayback/createPlayback';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import { FIXTURE_VIDEO } from '../../test-support/fixtureVideo/fixtureVideo';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { heldCopy } from '../../test-support/heldCopy/heldCopy';
import { idleFrameFill } from '../../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../../test-support/idleLayoutFill/idleLayoutFill';
import { idleLibrarySheet } from '../../test-support/idleLibrarySheet/idleLibrarySheet';
import { libraryFixture } from '../../test-support/libraryFixture/libraryFixture';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import type { CurrentSync, ImportRun } from '@/types';

interface Box {
  storage: LibraryStorage;
  importer: Importer;
  sync: Sync;
  /** The managed media directory. */
  media: string;
  /** Where the test makes the family's folders. */
  disk: string;
}

function sandbox(seam: (real: Media) => Media = (real) => real): Box {
  const dir = sandboxRoot('familyflix-sync-');
  const media = join(dir, 'media');
  const disk = join(dir, 'disk');
  mkdirSync(media);
  mkdirSync(disk);

  const storage = freshStorage();
  const importer = createImporter({
    storage,
    media: seam(createMedia(media, unfittedArt())),
    playback: createPlayback(
      media,
      fixedSlot(null),
      (id) =>
        storage.libraryFolders().find((folder) => folder.id === id)?.path ??
        null
    ),
    librarySheet: idleLibrarySheet(),
    layoutFill: idleLayoutFill(),
    frameFill: idleFrameFill(),
  });
  return {
    storage,
    importer,
    sync: createSync({ storage, importer }),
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

  it('refuses while an old scan runs, and never answers that scan as a sync', async () => {
    const hold = heldCopy('poster.png');
    const box = sandbox(hold.seam);
    const folder = listFilms(box);
    await box.importer.scan([folder], false, 'link');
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

  it('starts over an old scan waiting in review', async () => {
    const box = sandbox();
    const folder = listFilms(box);
    await box.importer.scan([folder], false, 'link');
    await untilImportReview(box.importer);

    expect((await syncOnce(box.sync)).added).toBe(0);
  });
});

describe('createSync.cancel', () => {
  it('stops the run, leaving no half-added title, and lets another start', async () => {
    const hold = heldCopy('poster.png');
    const box = sandbox(hold.seam);
    listFilms(box);
    await started(box.sync);
    await hold.reached;

    const stopped = box.sync.cancel();
    hold.release();
    await stopped;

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
