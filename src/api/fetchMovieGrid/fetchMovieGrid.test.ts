import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import type { MovieGridPayload } from '@/types';
import { fetchMovieGrid } from './fetchMovieGrid';

/**
 * 89, Playlists, Phase 10 (issue #850): every film's read, out of the library
 * feature now that the **Add titles dialog** reads it too.
 */

const PAYLOAD: MovieGridPayload = {
  movies: [makeMovie()],
  continuePlaylists: [],
  continueWatching: [],
};

const fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchMovieGrid', () => {
  it('asks a clean URL when nothing narrows it, and answers the payload', async () => {
    fetchMock.mockResolvedValue(okResponse(PAYLOAD));

    expect(await fetchMovieGrid({ sort: 'recently-added' })).toEqual(PAYLOAD);
    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual([
      '/api/movies',
    ]);
  });

  it('carries the order and the search to the route', async () => {
    fetchMock.mockResolvedValue(okResponse(PAYLOAD));

    await fetchMovieGrid({ sort: 'a-z', search: 'heat & dust' });

    const [path, query] = String(fetchMock.mock.calls[0][0]).split('?');
    expect(path).toBe('/api/movies');
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      sort: 'a-z',
      q: 'heat & dust',
    });
  });

  it('rejects when the route does not answer OK', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(fetchMovieGrid({ sort: 'a-z' })).rejects.toThrow();
  });
});
