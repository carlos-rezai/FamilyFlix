import type { LibraryStorage } from '../../library';

/**
 * The id of the linked folder at `path`, listed on the first call: a suite
 * whose rig lays its videos under one root links them there, straight through
 * storage, since only a **Linked video** plays.
 */
export function linkedRoot(
  storage: Pick<LibraryStorage, 'libraryFolders' | 'addLibraryFolder'>,
  path: string
): string {
  return (
    storage.libraryFolders().find((folder) => folder.path === path) ??
    storage.addLibraryFolder(path)
  ).id;
}
