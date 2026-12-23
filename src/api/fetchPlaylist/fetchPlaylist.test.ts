import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import {
  makePlaylist,
  playlistDetailJson,
} from '@/test-support/makePlaylist/makePlaylist';
import { movieEntry } from '@/test-support/makeQueueEntry/makeQueueEntry';
import {
  notFoundResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { fetchPlaylist } from './fetchPlaylist';

/**
 * 89, Playlists, Phase 5 (issue #842): one playlist's read, out of the
 * playlists feature now that the player asks for it too.
 */

const fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchPlaylist', () => {
  it('GETs the playlist by id and answers it, its queue included', async () => {
    const detail = {
      ...playlistDetailJson(
        makePlaylist({ items: [{ kind: 'movie', movieId: 'heat' }] }),
        ['Heat']
      ),
      queue: [movieEntry('heat', 'Heat')],
    };
    fetchMock.mockResolvedValue(okResponse(detail));

    expect(await fetchPlaylist('p1')).toEqual(detail);
    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual([
      '/api/playlists/p1',
    ]);
  });

  it('encodes an id that would otherwise break the path', async () => {
    fetchMock.mockResolvedValue(notFoundResponse());

    await fetchPlaylist('a/1 b');

    expect(String(fetchMock.mock.calls[0][0])).toBe('/api/playlists/a%2F1%20b');
  });

  it('answers null for one that isn’t there', async () => {
    fetchMock.mockResolvedValue(notFoundResponse('Playlist not found'));

    expect(await fetchPlaylist('gone')).toBeNull();
  });

  it('fails on any other refusal, and when the request can’t be made', async () => {
    fetchMock.mockResolvedValueOnce(serverErrorResponse());
    await expect(fetchPlaylist('p1')).rejects.toThrow(/500/);

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(fetchPlaylist('p1')).rejects.toThrow();
  });
});
