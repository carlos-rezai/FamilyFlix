import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { clearPickedDetails, fetchLibraryTree, fetchTitleFiles } from './api';
import type { LibraryTree, TitleFiles } from '@/types';
import {
  notFoundResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeLibraryMovie } from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 85: Library tree, Phase 1 (issue #794).
 *
 * `fetchLibraryTree`, the **Library tree**'s one read: `GET
 * /api/library-tree` → `{ folders, titles }`. One caller, so it lives with
 * the feature. A refused read rejects; the hook turns that into `null`.
 */

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

beforeEach(() => {
  fetchMock =
    vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchLibraryTree', () => {
  it('asks GET /api/library-tree', async () => {
    fetchMock.mockResolvedValue(okResponse({ folders: [], titles: [] }));

    await fetchLibraryTree();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe('/api/library-tree');
    expect(init?.method ?? 'GET').toBe('GET');
  });

  it('answers the tree as the route sent it', async () => {
    const tree: LibraryTree = {
      folders: [
        { id: 'f1', path: 'D:\\Movies', reachable: true, scanned: true },
      ],
      titles: [makeLibraryMovie({ id: 'm1', libraryFolderId: 'f1' })],
    };
    fetchMock.mockResolvedValue(okResponse(tree));

    await expect(fetchLibraryTree()).resolves.toEqual(tree);
  });

  it('rejects a refused read', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(fetchLibraryTree()).rejects.toThrow();
  });
});

/**
 * 85: Library tree, Phase 4 (issue #797).
 *
 * `fetchTitleFiles(kind, id)`, a Title folder's files read on its first
 * open: `GET /api/library-tree/movies/:id` or `/series/:id` → `TitleFiles`.
 * A refused read rejects.
 */
describe('fetchTitleFiles', () => {
  const FILES: TitleFiles = {
    files: [{ name: 'poster.jpg', kind: 'image' }],
    seasons: [
      {
        number: 1,
        folder: 'Season 01',
        files: [{ name: 'Bluey - S01E01.mp4', kind: 'video' }],
      },
    ],
  };

  it('asks GET /api/library-tree/movies/:id for a movie', async () => {
    fetchMock.mockResolvedValue(okResponse({ files: [], seasons: [] }));

    await fetchTitleFiles('movie', 'm1');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe('/api/library-tree/movies/m1');
    expect(init?.method ?? 'GET').toBe('GET');
  });

  it('asks GET /api/library-tree/series/:id for a series', async () => {
    fetchMock.mockResolvedValue(okResponse(FILES));

    await fetchTitleFiles('series', 's1');

    const [url] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe('/api/library-tree/series/s1');
  });

  it('answers the files as the route sent them', async () => {
    fetchMock.mockResolvedValue(okResponse(FILES));

    await expect(fetchTitleFiles('series', 's1')).resolves.toEqual(FILES);
  });

  it('rejects a refused read', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(fetchTitleFiles('movie', 'm1')).rejects.toThrow();
  });
});

/**
 * 85: Library tree, Phase 5 (issue #798).
 *
 * `clearPickedDetails(pick)`, **Clear details** over a **Pick**:
 * `POST /api/library-tree/clear-details` with the `TitlePick` as its JSON
 * body → the **Library tree** as it now stands. One title's Clear is a
 * one-title Pick. A refusal rejects.
 */
describe('clearPickedDetails', () => {
  const TREE: LibraryTree = {
    folders: [{ id: 'f1', path: 'D:\\Movies', reachable: true, scanned: true }],
    titles: [
      makeLibraryMovie({ id: 'm1', libraryFolderId: 'f1', details: 'none' }),
    ],
  };

  it('posts the pick to /api/library-tree/clear-details as JSON', async () => {
    fetchMock.mockResolvedValue(okResponse(TREE));

    await clearPickedDetails({ movieIds: ['m1'], seriesIds: [] });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe('/api/library-tree/clear-details');
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Content-Type')).toBe(
      'application/json'
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      movieIds: ['m1'],
      seriesIds: [],
    });
  });

  it('answers the tree as the route sent it', async () => {
    fetchMock.mockResolvedValue(okResponse(TREE));

    await expect(
      clearPickedDetails({ movieIds: ['m1'], seriesIds: [] })
    ).resolves.toEqual(TREE);
  });

  it('rejects a 404', async () => {
    fetchMock.mockResolvedValue(notFoundResponse());

    await expect(
      clearPickedDetails({ movieIds: [], seriesIds: ['s1'] })
    ).rejects.toThrow();
  });

  it('rejects a server error', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(
      clearPickedDetails({ movieIds: ['m1'], seriesIds: [] })
    ).rejects.toThrow();
  });
});
