import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeSeries } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import type { SeriesHomePayload } from '@/types';
import { fetchSeriesHome } from './fetchSeriesHome';

/**
 * 89, Playlists, Phase 10 (issue #850): every series' read, out of the library
 * feature now that the **Add titles dialog** reads it too.
 */

const PAYLOAD: SeriesHomePayload = {
  series: [makeSeries()],
  episodeCount: 9,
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

describe('fetchSeriesHome', () => {
  it('asks a clean URL when nothing narrows it, and answers the payload', async () => {
    fetchMock.mockResolvedValue(okResponse(PAYLOAD));

    expect(await fetchSeriesHome({ sort: 'recently-added' })).toEqual(PAYLOAD);
    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual([
      '/api/series',
    ]);
  });

  it('carries the order and the search to the route', async () => {
    fetchMock.mockResolvedValue(okResponse(PAYLOAD));

    await fetchSeriesHome({ sort: 'a-z', search: 'heat & dust' });

    const [path, query] = String(fetchMock.mock.calls[0][0]).split('?');
    expect(path).toBe('/api/series');
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      sort: 'a-z',
      q: 'heat & dust',
    });
  });

  it('rejects when the route does not answer OK', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(fetchSeriesHome({ sort: 'a-z' })).rejects.toThrow();
  });
});
