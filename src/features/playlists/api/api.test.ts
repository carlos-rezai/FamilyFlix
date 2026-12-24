import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import {
  conflictResponse,
  createdResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import {
  makePlaylist,
  playlistDetailJson,
  playlistSummaryJson,
} from '@/test-support/makePlaylist/makePlaylist';
import type { PlaylistItemRef } from '@/types';
import {
  createPlaylist,
  deletePlaylist,
  fetchPlaylists,
  renamePlaylist,
  restorePlaylist,
  savePlaylistItems,
  savePlaylistLoop,
} from './api';

/**
 * 89, Playlists, the refactor (issue #860): the playlists on the wire. Each
 * call's method, address, body and answer; a name in use is the route's own
 * sentence, and anything else refused rejects.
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

/** The one request that was issued: its method, its url and its JSON body. */
function onlyRequest() {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [input, init] = fetchMock.mock.calls[0];
  const headers = init?.headers as Record<string, string> | undefined;
  return {
    to: `${init?.method ?? 'GET'} ${String(input)}`,
    contentType: headers?.['Content-Type'],
    body:
      init?.body === undefined
        ? undefined
        : (JSON.parse(String(init.body)) as unknown),
  };
}

const JSON_TYPE = 'application/json';
const HEAT: PlaylistItemRef = { kind: 'movie', movieId: 'heat' };
const TAKEN = 'You already have a playlist called that.';

/** A `409` whose body holds no sentence. */
const wordlessConflict = () =>
  ({ ...conflictResponse(), json: () => Promise.resolve({}) }) as Response;

describe('fetchPlaylists', () => {
  it('GETs every playlist', async () => {
    const list = [playlistSummaryJson('p1', 'Friday', 2)];
    fetchMock.mockResolvedValue(okResponse(list));

    expect(await fetchPlaylists()).toEqual(list);
    expect(onlyRequest().to).toBe('GET /api/playlists');
  });

  it('rejects when it is refused', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(fetchPlaylists()).rejects.toThrow('500');
  });
});

describe('savePlaylistItems', () => {
  it('PUTs the whole list, and answers it as it was and as it is', async () => {
    const answer = {
      before: makePlaylist(),
      detail: playlistDetailJson(makePlaylist({ items: [HEAT] }), ['Heat']),
    };
    fetchMock.mockResolvedValue(okResponse(answer));

    expect(await savePlaylistItems('p1', [HEAT])).toEqual(answer);
    expect(onlyRequest()).toEqual({
      to: 'PUT /api/playlists/p1/items',
      contentType: JSON_TYPE,
      body: { items: [HEAT] },
    });
  });

  it('encodes an id that would otherwise break the path', async () => {
    fetchMock.mockResolvedValue(okResponse({}));

    await savePlaylistItems('a/1', []);

    expect(onlyRequest().to).toBe('PUT /api/playlists/a%2F1/items');
  });

  it('rejects when it is refused', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(savePlaylistItems('p1', [])).rejects.toThrow('500');
  });
});

describe('restorePlaylist', () => {
  it('PUTs the whole playlist, and answers it as stored', async () => {
    const whole = makePlaylist({ id: 'a/1', items: [HEAT] });
    const stored = { ...whole, items: [] };
    fetchMock.mockResolvedValue(okResponse(stored));

    expect(await restorePlaylist(whole)).toEqual(stored);
    expect(onlyRequest()).toEqual({
      to: 'PUT /api/playlists/a%2F1',
      contentType: JSON_TYPE,
      body: whole,
    });
  });

  it('rejects on a name taken meanwhile', async () => {
    fetchMock.mockResolvedValue(conflictResponse(TAKEN));

    await expect(restorePlaylist(makePlaylist())).rejects.toThrow('409');
  });
});

describe('deletePlaylist', () => {
  it('DELETEs it, and answers it as it was', async () => {
    const before = makePlaylist({ id: 'a/1' });
    fetchMock.mockResolvedValue(okResponse({ before }));

    expect(await deletePlaylist('a/1')).toEqual(before);
    expect(onlyRequest()).toMatchObject({
      to: 'DELETE /api/playlists/a%2F1',
      body: undefined,
    });
  });

  it('rejects when it is refused', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(deletePlaylist('p1')).rejects.toThrow('500');
  });
});

describe('savePlaylistLoop', () => {
  it('POSTs the switch, and answers what the route stored', async () => {
    fetchMock.mockResolvedValue(okResponse({ value: false }));

    expect(await savePlaylistLoop('a/1', true)).toBe(false);
    expect(onlyRequest()).toEqual({
      to: 'POST /api/playlists/a%2F1/loop',
      contentType: JSON_TYPE,
      body: { value: true },
    });
  });

  it('rejects when it is refused', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(savePlaylistLoop('p1', true)).rejects.toThrow('500');
  });
});

describe('renamePlaylist', () => {
  it('POSTs the name, and answers the one stored', async () => {
    fetchMock.mockResolvedValue(okResponse({ value: 'Saturday' }));

    expect(await renamePlaylist('a/1', ' Saturday ')).toEqual({
      ok: true,
      name: 'Saturday',
    });
    expect(onlyRequest()).toEqual({
      to: 'POST /api/playlists/a%2F1/name',
      contentType: JSON_TYPE,
      body: { value: ' Saturday ' },
    });
  });

  it('answers a name in use in the route’s own sentence', async () => {
    fetchMock.mockResolvedValue(conflictResponse(TAKEN));

    expect(await renamePlaylist('p1', 'Friday')).toEqual({
      ok: false,
      refusal: TAKEN,
    });
  });

  it('rejects on a 409 with no sentence', async () => {
    fetchMock.mockResolvedValue(wordlessConflict());

    await expect(renamePlaylist('p1', 'Friday')).rejects.toThrow('409');
  });

  it('rejects on any other refusal, whatever it says', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(renamePlaylist('p1', 'Friday')).rejects.toThrow('500');
  });
});

describe('createPlaylist', () => {
  const input = { name: 'Friday', items: [HEAT] };

  it('POSTs the name and the items, and answers the playlist made', async () => {
    const playlist = makePlaylist(input);
    fetchMock.mockResolvedValue(createdResponse(playlist));

    expect(await createPlaylist(input)).toEqual({ ok: true, playlist });
    expect(onlyRequest()).toEqual({
      to: 'POST /api/playlists',
      contentType: JSON_TYPE,
      body: input,
    });
  });

  it('answers a name in use in the route’s own sentence', async () => {
    fetchMock.mockResolvedValue(conflictResponse(TAKEN));

    expect(await createPlaylist(input)).toEqual({ ok: false, refusal: TAKEN });
  });

  it('rejects on a 409 with no sentence', async () => {
    fetchMock.mockResolvedValue(wordlessConflict());

    await expect(createPlaylist(input)).rejects.toThrow('409');
  });

  it('rejects on any other refusal, whatever it says', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    await expect(createPlaylist(input)).rejects.toThrow('500');
  });
});
