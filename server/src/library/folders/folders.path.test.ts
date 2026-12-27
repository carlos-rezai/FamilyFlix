// @vitest-environment node
//
// 94, Library sync, Phase 19 (issue #931): `libraryFolderPath(id)`, one
// **Library folder**'s path by its id, `null` for an id the list does not hold.
//
// Every **Linked video** opened asks for its folder's path, and a sync asks for
// every one held. `libraryFolders()` counts each folder's titles as it lists
// them, about a millisecond at 10,000 titles, so it is not what answers that.
//
// A real in-memory SQLite library through the public `LibraryStorage`.

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { freshStorage } from '../../test-support/freshStorage/freshStorage';

const MOVIES = join('E:', 'Movies');
const KIDS = join('D:', 'Kids');

describe('library: libraryFolderPath', () => {
  it('answers the path of the folder with that id', () => {
    const storage = freshStorage();
    const movies = storage.addLibraryFolder(MOVIES);
    const kids = storage.addLibraryFolder(KIDS);

    expect(storage.libraryFolderPath(movies.id)).toBe(MOVIES);
    expect(storage.libraryFolderPath(kids.id)).toBe(KIDS);
  });

  it('answers null for an id the list does not hold', () => {
    const storage = freshStorage();
    storage.addLibraryFolder(MOVIES);

    expect(storage.libraryFolderPath('no-such-folder')).toBeNull();
  });

  it('answers the new path once the folder is re-pointed', () => {
    const storage = freshStorage();
    const movies = storage.addLibraryFolder(MOVIES);

    storage.relocateLibraryFolder(movies.id, join('F:', 'Movies'));

    expect(storage.libraryFolderPath(movies.id)).toBe(join('F:', 'Movies'));
  });

  it('answers null once the folder is removed', () => {
    const storage = freshStorage();
    const movies = storage.addLibraryFolder(MOVIES);

    storage.removeLibraryFolder(movies.id);

    expect(storage.libraryFolderPath(movies.id)).toBeNull();
  });
});
