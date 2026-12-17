import type { LibraryTree } from '@/types';

const TREE_ENDPOINT = '/api/library-tree';

/**
 * The **Library tree**'s one read: its roots and every title. A refused read
 * rejects; the hook turns that into `null`.
 */
export async function fetchLibraryTree(): Promise<LibraryTree> {
  const response = await fetch(TREE_ENDPOINT);

  if (!response.ok) {
    throw new Error(`GET ${TREE_ENDPOINT} failed: ${response.status}`);
  }

  return (await response.json()) as LibraryTree;
}
