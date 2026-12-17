import type { LibraryTree, TitleFiles } from '@/types';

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

/**
 * A Title folder's **Title files**, read on its first open:
 * `GET /api/library-tree/movies/:id` or `/series/:id`. A refused read
 * rejects.
 */
export async function fetchTitleFiles(
  kind: 'movie' | 'series',
  id: string
): Promise<TitleFiles> {
  const url = `${TREE_ENDPOINT}/${kind === 'movie' ? 'movies' : 'series'}/${encodeURIComponent(id)}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`GET ${url} failed: ${response.status}`);
  }

  return (await response.json()) as TitleFiles;
}
