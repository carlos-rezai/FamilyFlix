// @vitest-environment node
//
// 94, Library sync, Phase 19 (issue #931): a film plays without a stutter while
// a large library syncs.
//
// The server that syncs is the one that sends the film, on one thread. So a
// sync asks whether held videos are still there a batch at a time and lets the
// loop turn between two batches, and it never reads the whole list of
// **Library folders** once per held video.
//
// Counted, not timed: how many held videos one turn of the loop asks about, and
// how often the list is read. The runs are real, over small files in sandboxed
// Library folders.

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { describe, expect, it, vi } from 'vitest';

import { createSync, type Sync } from './createSync';
import { createEnrichment } from '../../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../../import-backup/createImporter/createImporter';
import type { LibraryStorage } from '../../library';
import { createMedia } from '../../media/createMedia/createMedia';
import {
  createPlayback,
  type Playback,
} from '../../playback/createPlayback/createPlayback';
import { fakeTmdb } from '../../test-support/fakeTmdb/fakeTmdb';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { idleFrameFill } from '../../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../../test-support/idleLayoutFill/idleLayoutFill';
import { idleLibrarySheet } from '../../test-support/idleLibrarySheet/idleLibrarySheet';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';

/** Held videos in the large library: well over any one batch. */
const HELD = 250;

/** The most held videos one turn of the loop may ask the disk about. */
const BATCH = 100;

type FolderPath = (storage: LibraryStorage, id: string) => string | null;

/** The path read off the whole list. */
const offTheList: FolderPath = (storage, id) =>
  storage.libraryFolders().find((folder) => folder.id === id)?.path ?? null;

/** The path read by its id, as the composition root is to read it. */
const byItsId: FolderPath = (storage, id) => storage.libraryFolderPath(id);

interface Rig {
  storage: LibraryStorage;
  sync: Sync;
  /** Every held video the run asks about is asked through this. */
  playback: Playback;
  /** The one linked folder, and its id. */
  folder: string;
  folderId: string;
}

function rig(folderPath: FolderPath): Rig {
  const root = sandboxRoot('familyflix-held-');
  const media = join(root, 'media');
  const folder = join(root, 'Library');
  mkdirSync(media);
  mkdirSync(folder);

  const storage = freshStorage();
  const managed = createMedia(media, unfittedArt());
  const playback = createPlayback(media, fixedSlot(null), (id) =>
    folderPath(storage, id)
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
  const enrichment = createEnrichment({
    storage,
    client: fakeTmdb({}),
    media: managed,
    playback,
    layoutFill,
  });
  const { id: folderId } = storage.addLibraryFolder(folder);
  return {
    storage,
    sync: createSync({ storage, importer, enrichment }),
    playback,
    folder,
    folderId,
  };
}

function putFilms(folder: string, films: number): void {
  for (let n = 1; n <= films; n += 1) {
    const dir = join(folder, `Film ${n} (2001)`);
    mkdirSync(dir);
    writeFileSync(join(dir, 'film.mp4'), 'a film');
  }
}

/** One show, its episodes in seasons of fifty. */
function putEpisodes(folder: string, episodes: number): void {
  for (let n = 0; n < episodes; n += 1) {
    const season = String(Math.floor(n / 50) + 1).padStart(2, '0');
    const episode = String((n % 50) + 1).padStart(2, '0');
    const dir = join(folder, 'Tidewater (2018)', `Season ${season}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, `Tidewater S${season}E${episode}.mp4`),
      'an episode'
    );
  }
}

/** One whole sync, to its end. */
async function syncOnce(sync: Sync): Promise<void> {
  const outcome = await sync.start({ source: 'folders' });
  expect(outcome.kind).toBe('started');
  await vi.waitFor(() => expect(sync.current()?.phase).toBe('finished'), {
    timeout: 20_000,
    interval: 5,
  });
}

/**
 * The most held videos asked about in any one turn of the loop during a sync,
 * and how many it asked about in all. A request waiting is answered between
 * two turns, never within one.
 */
async function askedDuring({
  sync,
  playback,
}: Rig): Promise<{ most: number; all: number }> {
  let inTurn = 0;
  let most = 0;
  let all = 0;
  const real = playback.videoFile;
  const asked = vi.spyOn(playback, 'videoFile').mockImplementation((video) => {
    inTurn += 1;
    all += 1;
    most = Math.max(most, inTurn);
    return real(video);
  });

  let over = false;
  const turning = (async () => {
    while (!over) {
      await nextTurn();
      inTurn = 0;
    }
  })();
  try {
    await syncOnce(sync);
  } finally {
    over = true;
    await turning;
    asked.mockRestore();
  }
  return { most, all };
}

describe('createSync: a film playing while a large library syncs', () => {
  it('lets other requests in between two batches of held films', async () => {
    const box = rig(offTheList);
    putFilms(box.folder, HELD);
    await syncOnce(box.sync);
    expect(box.storage.listMovies({ sort: 'a-z' })).toHaveLength(HELD);

    const { most, all } = await askedDuring(box);

    expect(all).toBeGreaterThanOrEqual(HELD);
    expect(most).toBeLessThanOrEqual(BATCH);
  }, 60_000);

  it('lets other requests in between two batches of held episodes', async () => {
    const box = rig(offTheList);
    putEpisodes(box.folder, HELD);
    await syncOnce(box.sync);
    const [show] = box.storage.getSeriesHome().series;
    expect(box.storage.listEpisodes(show.id)).toHaveLength(HELD);

    const { most, all } = await askedDuring(box);

    expect(all).toBeGreaterThanOrEqual(HELD);
    expect(most).toBeLessThanOrEqual(BATCH);
  }, 60_000);

  it('lets other requests in while it lists films whose videos are gone', async () => {
    const box = rig(offTheList);
    putFilms(box.folder, HELD);
    await syncOnce(box.sync);
    for (let n = 1; n <= HELD; n += 1) {
      rmSync(join(box.folder, `Film ${n} (2001)`), { recursive: true });
    }

    const { most, all } = await askedDuring(box);

    // Asked once before the walk and again after it.
    expect(all).toBeGreaterThanOrEqual(HELD * 2);
    expect(most).toBeLessThanOrEqual(BATCH);
    expect(box.sync.last()?.problems).toHaveLength(HELD);
  }, 60_000);

  it('lists no film deleted while the gone videos are looked for', async () => {
    const box = rig(offTheList);
    putFilms(box.folder, HELD);
    await syncOnce(box.sync);
    for (let n = 1; n <= HELD; n += 1) {
      rmSync(join(box.folder, `Film ${n} (2001)`), { recursive: true });
    }

    // Deleted elsewhere as the first of them is asked about: the last one asked.
    const real = box.playback.videoFile;
    let last: string | null = null;
    const asked = vi
      .spyOn(box.playback, 'videoFile')
      .mockImplementation((video) => {
        if (last === null) {
          last = box.storage.listMovies({ sort: 'a-z' }).at(-1)?.id ?? null;
          setImmediate(() => box.storage.deleteMovie(last as string));
        }
        return real(video);
      });
    await syncOnce(box.sync);
    asked.mockRestore();

    const problems = box.sync.last()?.problems ?? [];
    expect(problems).toHaveLength(HELD - 1);
    expect(problems.map((problem) => problem.movieId)).not.toContain(last);
  }, 60_000);

  it('stops asking once the sync is cancelled', async () => {
    const box = rig(offTheList);
    putFilms(box.folder, HELD);
    await syncOnce(box.sync);

    const real = box.playback.videoFile;
    let cancelling: Promise<void> | null = null;
    const asked = vi
      .spyOn(box.playback, 'videoFile')
      .mockImplementation((video) => {
        cancelling ??= new Promise((settled) => {
          setImmediate(() => settled(box.sync.cancel()));
        });
        return real(video);
      });
    await box.sync.start({ source: 'folders' });
    await vi.waitFor(() => expect(cancelling).not.toBeNull());
    await cancelling;
    const calls = asked.mock.calls.length;
    asked.mockRestore();

    expect(box.sync.current()?.phase).toBe('cancelled');
    expect(calls).toBeLessThanOrEqual(BATCH);
  }, 60_000);

  it('reads the folder list no oftener for thirty held films than for three', async () => {
    const readsFor = async (films: number): Promise<number> => {
      const box = rig(byItsId);
      expect(byItsId(box.storage, box.folderId)).toBe(box.folder);
      putFilms(box.folder, films);
      await syncOnce(box.sync);
      const list = vi.spyOn(box.storage, 'libraryFolders');
      await syncOnce(box.sync);
      return list.mock.calls.length;
    };

    expect(await readsFor(30)).toBe(await readsFor(3));
  }, 60_000);
});
