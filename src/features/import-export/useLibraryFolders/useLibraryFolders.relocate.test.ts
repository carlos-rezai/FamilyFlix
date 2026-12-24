import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

import { useLibraryFolders } from './useLibraryFolders';
import type { LibraryFolder, LibraryFolderView } from '@/types';
import {
  createdResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeLibraryFolder } from '@/test-support/makeLibraryFolder/makeLibraryFolder';

/**
 * 90, Drive handover, Phase 5: "The row redrawn in place" (issue #869).
 *
 * `POST /api/library-folders` answers a **Relocate** `200` with the folder
 * under the id it always had. The hook replaces that row where it stands: the
 * path and the titles are the answer's, the **Left-out videos** count, which
 * the answer does not carry, is the row's own. Only an id not yet listed is
 * appended.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const KIDS: LibraryFolderView = {
  ...makeLibraryFolder({ id: 'f-kids', path: 'D:\\Kids', titleCount: 3 }),
  leftOut: 1,
};

/** The **Unreachable** folder, between two that can be reached. */
const MOVIES: LibraryFolderView = {
  ...makeLibraryFolder({
    id: 'f-movies',
    path: 'E:\\Movies',
    titleCount: 12,
    reachable: false,
  }),
  leftOut: 4,
};

const SERIES: LibraryFolderView = {
  ...makeLibraryFolder({ id: 'f-series', path: 'D:\\Series', titleCount: 5 }),
  leftOut: 0,
};

/** The route's answer to a Relocate: no Left-out count in it. */
const MOVED: LibraryFolder = makeLibraryFolder({
  id: 'f-movies',
  path: 'H:\\Movies',
  titleCount: 12,
});

const FILMS: LibraryFolder = makeLibraryFolder({
  id: 'f-films',
  path: 'G:\\Films',
  scannedAt: null,
});

/** The list as first read, then each path's answer to its add. */
async function landedHook() {
  fetchMock.mockImplementation((_input, init) => {
    if (init?.method !== 'POST') {
      return Promise.resolve(okResponse([KIDS, MOVIES, SERIES]));
    }
    const { path } = JSON.parse(String(init.body)) as { path: string };
    return Promise.resolve(
      path === MOVED.path ? okResponse(MOVED) : createdResponse(FILMS)
    );
  });
  const { result } = renderHook(() => useLibraryFolders());
  await waitFor(() => expect(result.current.folders).toHaveLength(3));
  return result;
}

describe('useLibraryFolders: a folder answered under a listed id', () => {
  it('replaces that row in place, its left-out count kept', async () => {
    const result = await landedHook();

    let added = false;
    await act(async () => {
      added = await result.current.add('H:\\Movies');
    });

    expect(added).toBe(true);
    expect(result.current.folders).toEqual([
      KIDS,
      { ...MOVED, leftOut: 4 },
      SERIES,
    ]);
  });

  it('appends the next new folder below, no folder listed twice', async () => {
    const result = await landedHook();

    await act(async () => {
      await result.current.add('H:\\Movies');
      await result.current.add('G:\\Films');
    });

    expect(result.current.folders).toEqual([
      KIDS,
      { ...MOVED, leftOut: 4 },
      SERIES,
      { ...FILMS, leftOut: 0 },
    ]);
  });
});
