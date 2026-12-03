import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { fetchNextGenres } from './api';
import type { GenreListPayload } from '@/types';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';

// 80, Second genre, Phase 2 (issue #752): the **Next genres** a **Then pill**
// offers, from `GET /api/genre/:name/next`.

const NEXT: GenreListPayload = {
  total: 3,
  genres: [
    { id: 'g2', name: 'Comedy', count: 2 },
    { id: 'g3', name: 'Drama', count: 1 },
  ],
};

let fetchMock: ReturnType<
  typeof vi.fn<(input: RequestInfo | URL) => Promise<Response>>
>;

beforeEach(() => {
  fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function onlyRequestUrl(): string {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  return String(fetchMock.mock.calls[0][0]);
}

describe('fetchNextGenres', () => {
  it('GETs the Genre’s next route and returns the payload it answers with', async () => {
    fetchMock.mockResolvedValue(okResponse(NEXT));

    const list = await fetchNextGenres(['Horror']);

    expect(onlyRequestUrl()).toBe('/api/genre/Horror/next');
    expect(list).toEqual(NEXT);
  });

  it('encodes a Genre with a space in it', async () => {
    fetchMock.mockResolvedValue(okResponse(NEXT));

    await fetchNextGenres(['Science Fiction']);

    expect(onlyRequestUrl()).toBe('/api/genre/Science%20Fiction/next');
  });

  it('throws on a failed response', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(fetchNextGenres(['Horror'])).rejects.toThrow();
  });
});
