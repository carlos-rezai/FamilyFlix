// @vitest-environment node
//
// 90, Drive handover, Phase 3 (issue #865): the folders slice's read and
// write of a **Library folder**'s sheet hash, over migration 21's
// `library_folders.sheet_hash`:
//
// - `sheetHash(id)` answers the hash stored, `null` when there is none;
// - `setSheetHash(id, hash)` stores it on exactly the folder it names.
//
// A real in-memory SQLite library through the public `LibraryStorage`.

import { describe, expect, it } from 'vitest';

import { freshStorage } from '../../test-support/freshStorage/freshStorage';

const HASH = 'a'.repeat(64);
const LATER_HASH = 'b'.repeat(64);

describe('library: a Library folder’s sheet hash', () => {
  it('is null for a folder just added', () => {
    const storage = freshStorage();
    const films = storage.addLibraryFolder('E:\\Movies');

    expect(storage.sheetHash(films.id)).toBeNull();
  });

  it('is stored on exactly the folder it names', () => {
    const storage = freshStorage();
    const films = storage.addLibraryFolder('E:\\Movies');
    const kids = storage.addLibraryFolder('D:\\Kids');

    storage.setSheetHash(films.id, HASH);

    expect(storage.sheetHash(films.id)).toBe(HASH);
    expect(storage.sheetHash(kids.id)).toBeNull();
  });

  it('is replaced by a later one', () => {
    const storage = freshStorage();
    const films = storage.addLibraryFolder('E:\\Movies');
    storage.setSheetHash(films.id, HASH);

    storage.setSheetHash(films.id, LATER_HASH);

    expect(storage.sheetHash(films.id)).toBe(LATER_HASH);
  });
});
