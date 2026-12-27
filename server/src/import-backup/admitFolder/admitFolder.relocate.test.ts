// @vitest-environment node
//
// 90, Drive handover, Phase 5 (issue #868): **Relocate** by hand.
//
// Past every refusal, `admitFolder` tries the typed path against each
// **Unreachable** folder, in the list's order; the first it proves to be the
// **Moved folder** of is Relocated and answered `relocated`, its id kept. A
// reachable folder is never Relocated, a refusal always comes first, and a
// write that loses a race for the path leaves the folder as it was. The
// Relocate is a **Library change**, so a waiting **Library sheet** is written,
// unless it is a **Foreign sheet**.
//
// Real directories under `sandboxRoot`, over a fresh in-memory library; a
// folder is moved as the household moves one, by a rename.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { SHEET_COLUMNS } from '@/types';
import type { LibraryStorage } from '../../library';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import {
  createLibrarySheet,
  LIBRARY_SHEET,
} from '../createLibrarySheet/createLibrarySheet';
import { readSheet } from '../readSheet/readSheet';
import { admitFolder } from './admitFolder';

const FILMS = ['Heat (1995)/Heat.mkv', 'Alien (1979)/Alien.mkv'];

/** An empty disk, and a media directory no folder on it overlaps. */
function sandbox(): { disk: string; media: string } {
  const root = sandboxRoot('familyflix-relocate-');
  const disk = join(root, 'disk');
  const media = join(root, 'media');
  mkdirSync(disk);
  mkdirSync(media);
  return { disk, media };
}

/** Put the films in a folder on disk, answering its path. */
function placeFilms(root: string): string {
  for (const film of FILMS) {
    mkdirSync(dirname(join(root, film)), { recursive: true });
    writeFileSync(join(root, film), 'a film');
  }
  return root;
}

/** List a folder with both films linked into it, answering its id. */
function listWithFilms(storage: LibraryStorage, path: string): string {
  const { id } = storage.addLibraryFolder(path);
  for (const videoPath of FILMS) {
    storage.addMovie(newMovie({ videoPath, videoFolderId: id }));
  }
  return id;
}

/** Every listed folder, as its id and path. */
const listed = (storage: LibraryStorage) =>
  storage.libraryFolders().map(({ id, path }) => ({ id, path }));

describe('admitFolder: a Relocate', () => {
  it('re-points the Unreachable folder it proves to be, its id kept', async () => {
    const { disk, media } = sandbox();
    const storage = freshStorage();
    const old = join(disk, 'Movies');
    const id = listWithFilms(storage, old);
    storage.markScanned([id], '2026-10-28T09:30:00.000Z');
    const moved = placeFilms(join(disk, 'Films'));

    const admission = await admitFolder(storage, moved, media);

    expect(admission).toEqual({
      kind: 'relocated',
      folder: {
        id,
        path: moved,
        titleCount: 0,
        reachable: true,
        scannedAt: '2026-10-28T09:30:00.000Z',
      },
    });
    expect(listed(storage)).toEqual([{ id, path: moved }]);
  });

  it('Relocates the first listed of two Unreachable folders it proves to be', async () => {
    const { disk, media } = sandbox();
    const storage = freshStorage();
    const first = listWithFilms(storage, join(disk, 'First'));
    const second = listWithFilms(storage, join(disk, 'Second'));
    const moved = placeFilms(join(disk, 'Films'));

    await expect(admitFolder(storage, moved, media)).resolves.toMatchObject({
      kind: 'relocated',
      folder: { id: first, path: moved },
    });
    expect(listed(storage)).toEqual([
      { id: first, path: moved },
      { id: second, path: join(disk, 'Second') },
    ]);
  });

  it('passes over a reachable folder with the same films for the Unreachable one', async () => {
    const { disk, media } = sandbox();
    const storage = freshStorage();
    const here = placeFilms(join(disk, 'Here'));
    const reachable = listWithFilms(storage, here);
    const away = listWithFilms(storage, join(disk, 'Away'));
    const moved = placeFilms(join(disk, 'Films'));

    await expect(admitFolder(storage, moved, media)).resolves.toMatchObject({
      kind: 'relocated',
      folder: { id: away },
    });
    expect(listed(storage)).toEqual([
      { id: reachable, path: here },
      { id: away, path: moved },
    ]);
  });

  it('Relocates the old folder once the new one, listed too, is removed and added again', async () => {
    const { disk, media } = sandbox();
    const storage = freshStorage();
    const old = listWithFilms(storage, join(disk, 'Movies'));
    const moved = placeFilms(join(disk, 'Films'));
    const twin = storage.addLibraryFolder(moved);

    await expect(admitFolder(storage, moved, media)).resolves.toMatchObject({
      kind: 'clash',
      clash: { overlap: 'same' },
    });
    expect(storage.removeLibraryFolder(twin.id)).toEqual({ kind: 'removed' });

    await expect(admitFolder(storage, moved, media)).resolves.toMatchObject({
      kind: 'relocated',
      folder: { id: old, path: moved },
    });
    expect(listed(storage)).toEqual([{ id: old, path: moved }]);
  });

  it('leaves the folder as it was when another add takes the path first', async () => {
    const { disk, media } = sandbox();
    const storage = freshStorage();
    const old = join(disk, 'Movies');
    const id = listWithFilms(storage, old);
    const moved = placeFilms(join(disk, 'Films'));
    const winner = storage.addLibraryFolder(moved);
    const tried: string[] = [];
    // An add that read the list before the winner landed.
    const racing: LibraryStorage = {
      ...storage,
      libraryFolders: () =>
        storage.libraryFolders().filter((folder) => folder.id !== winner.id),
      relocateLibraryFolder: (folderId, path) => {
        tried.push(folderId);
        return storage.relocateLibraryFolder(folderId, path);
      },
    };

    await expect(admitFolder(racing, moved, media)).resolves.toEqual({
      kind: 'clash',
      clash: { overlap: 'same', folder: moved },
    });
    // The race was the Relocate's own, not the plain add's.
    expect(tried).toEqual([id]);
    expect(listed(storage)).toEqual([
      { id, path: old },
      { id: winner.id, path: moved },
    ]);
  });
});

describe('admitFolder: not a Relocate', () => {
  it('adds an unrelated folder beside an Unreachable one', async () => {
    const { disk, media } = sandbox();
    const storage = freshStorage();
    const old = join(disk, 'Movies');
    const id = listWithFilms(storage, old);
    const unrelated = join(disk, 'Holidays');
    mkdirSync(unrelated);

    const admission = await admitFolder(storage, unrelated, media);

    expect(admission).toMatchObject({
      kind: 'added',
      folder: { path: unrelated },
    });
    expect(listed(storage)).toEqual([
      { id, path: old },
      { id: expect.not.stringMatching(id), path: unrelated },
    ]);
  });

  it('adds a copy of a reachable folder as a new one', async () => {
    const { disk, media } = sandbox();
    const storage = freshStorage();
    const here = placeFilms(join(disk, 'Here'));
    const id = listWithFilms(storage, here);
    const copy = placeFilms(join(disk, 'Copy'));

    await expect(admitFolder(storage, copy, media)).resolves.toMatchObject({
      kind: 'added',
      folder: { path: copy },
    });
    expect(listed(storage)[0]).toEqual({ id, path: here });
  });
});

describe('admitFolder: every refusal comes before a Relocate', () => {
  it('refuses a path inside a listed folder, though it is the Moved folder', async () => {
    const { disk, media } = sandbox();
    const storage = freshStorage();
    const old = listWithFilms(storage, join(disk, 'Movies'));
    const outer = join(disk, 'All');
    const moved = placeFilms(join(outer, 'Films'));
    storage.addLibraryFolder(outer);

    await expect(admitFolder(storage, moved, media)).resolves.toEqual({
      kind: 'clash',
      clash: { overlap: 'inside', folder: outer },
    });
    expect(listed(storage)[0]).toEqual({ id: old, path: join(disk, 'Movies') });
  });

  it('refuses a path holding the Unreachable folder itself', async () => {
    const { disk, media } = sandbox();
    const storage = freshStorage();
    const old = join(disk, 'All', 'Movies');
    const id = listWithFilms(storage, old);
    const outer = placeFilms(join(disk, 'All'));

    await expect(admitFolder(storage, outer, media)).resolves.toEqual({
      kind: 'clash',
      clash: { overlap: 'contains', folder: old },
    });
    expect(listed(storage)).toEqual([{ id, path: old }]);
  });

  it('refuses a path inside the media directory, though it is the Moved folder', async () => {
    const { disk, media } = sandbox();
    const storage = freshStorage();
    const old = join(disk, 'Movies');
    const id = listWithFilms(storage, old);
    const moved = placeFilms(join(media, 'Films'));

    await expect(admitFolder(storage, moved, media)).resolves.toEqual({
      kind: 'refused',
      refusal: 'media',
    });
    expect(listed(storage)).toEqual([{ id, path: old }]);
  });
});

describe('admitFolder: the sheet waiting on a Relocate', () => {
  /**
   * A scanned folder holding Heat, rated while the folder was away, then the
   * folder found at its new path; the writer wired as `main.ts` wires it.
   */
  async function ratedWhileAway(sheetHash: string | null) {
    const { disk, media } = sandbox();
    const storage = freshStorage();
    const old = placeFilms(join(disk, 'Movies'));
    const { id } = storage.addLibraryFolder(old);
    storage.markScanned([id], '2026-10-28T09:30:00.000Z');
    const heat = storage.addMovie(
      newMovie({
        title: 'Heat',
        year: 1995,
        videoPath: 'Heat (1995)/Heat.mkv',
        videoFolderId: id,
      })
    );
    storage.setSourceFolder(heat.id, id, 'Heat (1995)');
    if (sheetHash !== null) {
      storage.setSheetHash(id, sheetHash);
      mkdirSync(dirname(join(old, LIBRARY_SHEET)), { recursive: true });
      writeFileSync(join(old, LIBRARY_SHEET), `${SHEET_COLUMNS.join(',')}\r\n`);
    }
    const sheet = createLibrarySheet({ storage });
    storage.onChange((folderIds) => sheet.touch(folderIds));

    const moved = join(disk, 'Films');
    renameSync(old, moved);
    storage.setRating(heat.id, 8);
    await sheet.flush();
    return { storage, media, moved, sheet, onDisk: join(moved, LIBRARY_SHEET) };
  }

  it('is written at the new path', async () => {
    const { storage, media, moved, sheet, onDisk } = await ratedWhileAway(null);
    expect(existsSync(onDisk)).toBe(false);

    await admitFolder(storage, moved, media);
    await sheet.flush();

    expect(existsSync(onDisk)).toBe(true);
    const rows = await readSheet(readFileSync(onDisk), LIBRARY_SHEET);
    expect(rows.find((row) => row.title === 'Heat')?.rating).toBe(8);
  });

  it('is left alone when it is a Foreign sheet', async () => {
    const { storage, media, moved, sheet, onDisk } = await ratedWhileAway(
      '0'.repeat(64)
    );
    const foreign = readFileSync(onDisk);

    await expect(admitFolder(storage, moved, media)).resolves.toMatchObject({
      kind: 'relocated',
    });
    await sheet.flush();

    expect(readFileSync(onDisk).equals(foreign)).toBe(true);
  });
});
