import type { LibraryStorage } from '../../library';

/**
 * Where a listed **Library folder** lies, by its id: what `createPlayback`
 * asks to find a **Linked video**, answered from `storage` as the server
 * answers it. `null` for a folder no longer listed.
 */
export const folderPathIn =
  (storage: LibraryStorage) =>
  (id: string): string | null =>
    storage.libraryFolders().find((folder) => folder.id === id)?.path ?? null;
