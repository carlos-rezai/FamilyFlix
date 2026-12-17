import type { LibraryTree } from '@/types';
import { okResponse } from '../fakeResponse/fakeResponse';

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

/** A library with no Library folder: the tree draws its one note. */
export const EMPTY_LIBRARY_TREE: LibraryTree = { folders: [], titles: [] };

/**
 * A `fetch` that answers `GET /api/library-tree` with `tree` and hands every
 * other request to `fetch`: for a suite whose screen draws the **Library
 * tree** beside what it is about, so its own stub, and the calls it reads,
 * stay its own.
 */
export function withLibraryTree(
  fetch: FetchFn,
  tree: LibraryTree = EMPTY_LIBRARY_TREE
): FetchFn {
  return (input, init) =>
    String(input) === '/api/library-tree'
      ? Promise.resolve(okResponse(tree))
      : fetch(input, init);
}
