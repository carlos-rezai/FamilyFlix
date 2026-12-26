import type { LibraryFolderView } from '@/types';

const FOLDERS_ENDPOINT = '/api/library-folders';

/**
 * The **Library folders** in the order added, each with its title count and
 * whether the disk could reach it just now. Any status but a `200` rejects.
 */
export async function fetchLibraryFolders(): Promise<LibraryFolderView[]> {
  const response = await fetch(FOLDERS_ENDPOINT);

  if (!response.ok) {
    throw new Error(`GET ${FOLDERS_ENDPOINT} failed: ${response.status}`);
  }

  return (await response.json()) as LibraryFolderView[];
}
