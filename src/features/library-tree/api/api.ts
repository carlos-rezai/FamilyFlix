import type { LibraryTree, TitleFiles, TitlePick } from '@/types';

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

/**
 * **Clear details** over a **Pick**: `POST /api/library-tree/clear-details`
 * with the `TitlePick` as JSON, answering the **Library tree** as it now
 * stands. One title's Clear is a one-title Pick. A refusal rejects.
 */
export async function clearPickedDetails(
  pick: TitlePick
): Promise<LibraryTree> {
  const url = `${TREE_ENDPOINT}/clear-details`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(pick),
  });

  if (!response.ok) {
    throw new Error(`POST ${url} failed: ${response.status}`);
  }

  return (await response.json()) as LibraryTree;
}

/**
 * The bulk **Delete** over a **Pick**: `POST /api/library-tree/delete` with
 * the `TitlePick` as JSON, answering the **Library tree** as it now stands.
 * A refusal rejects.
 */
export async function deletePickedTitles(
  pick: TitlePick
): Promise<LibraryTree> {
  const url = `${TREE_ENDPOINT}/delete`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(pick),
  });

  if (!response.ok) {
    throw new Error(`POST ${url} failed: ${response.status}`);
  }

  return (await response.json()) as LibraryTree;
}
