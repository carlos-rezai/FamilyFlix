// @vitest-environment node
//
// 90, Drive handover, Phase 3 (issue #865): the sheet's hash is kept.
//
// The **Library sheet writer** records the SHA-256 of every sheet it writes,
// or finds already holding the bytes it would write, on the sheet's **Library
// folder**. It skips no sheet for its hash yet.
//
// Real in-memory SQLite, a real temporary Library folder, the hash taken here
// from the bytes on disk; only `setTimeout` is faked.

import { createHash } from 'node:crypto';
import {
  mkdirSync,
  readFileSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SHEET_COLUMNS } from '@/types';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { readSheet } from '../readSheet/readSheet';
import { createLibrarySheet, LIBRARY_SHEET } from './createLibrarySheet';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
});

/** A hash no sheet here has: another sheet's, stored before. */
const STALE_HASH = '0'.repeat(64);

/** A library over `root`, holding Heat in a scanned folder, and its writer. */
function libraryOver(root: string) {
  const storage = freshStorage();
  const folder = storage.addLibraryFolder(root);
  storage.markScanned([folder.id], '2026-01-01T00:00:00.000Z');
  const heat = storage.addMovie(
    newMovie({
      title: 'Heat',
      year: 1995,
      videoPath: 'Heat (1995)/Heat.mkv',
      videoFolderId: folder.id,
    })
  );
  storage.setSourceFolder(heat.id, folder.id, 'Heat (1995)');
  const sheet = createLibrarySheet({ storage });

  /** Rate Heat and write the folder's sheet. */
  async function rate(rating: number): Promise<void> {
    storage.setRating(heat.id, rating);
    sheet.touch([folder.id]);
    await sheet.flush();
  }

  return { storage, folder, rate };
}

/** A Library folder on disk with Heat in it and no sheet. */
function folderOnDisk(): string {
  const root = join(sandboxRoot('familyflix-sheet-hash-'), 'Movies');
  mkdirSync(join(root, 'Heat (1995)'), { recursive: true });
  writeFileSync(join(root, 'Heat (1995)', 'Heat.mkv'), 'a film');
  return root;
}

const sheetOf = (root: string): string => join(root, LIBRARY_SHEET);

/** Put a sheet that reads, holding no title, in the folder. */
function placeOtherSheet(root: string): void {
  mkdirSync(dirname(sheetOf(root)), { recursive: true });
  writeFileSync(sheetOf(root), `${SHEET_COLUMNS.join(',')}\r\n`);
}

/** The SHA-256 of the sheet on disk, in hex. */
function hashOnDisk(root: string): string {
  return createHash('sha256')
    .update(readFileSync(sheetOf(root)))
    .digest('hex');
}

/** Heat's rating in the sheet on disk; `undefined` with no row of its own. */
async function ratingOnDisk(root: string) {
  const rows = await readSheet(readFileSync(sheetOf(root)), LIBRARY_SHEET);
  return rows.find((row) => row.title === 'Heat')?.rating;
}

describe('createLibrarySheet: the hash of a sheet it writes', () => {
  it('is recorded for a brand-new sheet', async () => {
    const root = folderOnDisk();
    const { storage, folder, rate } = libraryOver(root);

    await rate(8);

    expect(await ratingOnDisk(root)).toBe(8);
    expect(storage.sheetHash(folder.id)).toBe(hashOnDisk(root));
  });

  it('is recorded for a sheet on disk it replaces with no hash stored', async () => {
    const root = folderOnDisk();
    placeOtherSheet(root);
    const { storage, folder, rate } = libraryOver(root);

    await rate(8);

    expect(await ratingOnDisk(root)).toBe(8);
    expect(storage.sheetHash(folder.id)).toBe(hashOnDisk(root));
  });

  it('follows the sheet when it is written again', async () => {
    const root = folderOnDisk();
    const { storage, folder, rate } = libraryOver(root);
    await rate(8);
    const first = hashOnDisk(root);

    await rate(6);

    expect(await ratingOnDisk(root)).toBe(6);
    expect(hashOnDisk(root)).not.toBe(first);
    expect(storage.sheetHash(folder.id)).toBe(hashOnDisk(root));
  });

  // Issue #866 turns this one around: such a sheet is a **Foreign sheet**,
  // which the writer then leaves alone.
  it('is recorded over another hash stored, the sheet not skipped for it', async () => {
    const root = folderOnDisk();
    placeOtherSheet(root);
    const { storage, folder, rate } = libraryOver(root);
    storage.setSheetHash(folder.id, STALE_HASH);

    await rate(8);

    expect(await ratingOnDisk(root)).toBe(8);
    expect(storage.sheetHash(folder.id)).toBe(hashOnDisk(root));
  });
});

describe('createLibrarySheet: the hash of a sheet already holding its bytes', () => {
  it.each<[string, string | null]>([
    ['no hash', null],
    ['another hash', STALE_HASH],
  ])('is recorded with %s stored, the file left alone', async (_, stored) => {
    const root = folderOnDisk();
    // The same library elsewhere wrote the sheet, so this one has no hash.
    await libraryOver(root).rate(8);
    const long = new Date('2020-01-01T00:00:00.000Z');
    utimesSync(sheetOf(root), long, long);
    const { storage, folder, rate } = libraryOver(root);
    if (stored !== null) {
      storage.setSheetHash(folder.id, stored);
    }

    await rate(8);

    expect(statSync(sheetOf(root)).mtimeMs).toBe(long.getTime());
    expect(storage.sheetHash(folder.id)).toBe(hashOnDisk(root));
  });
});
