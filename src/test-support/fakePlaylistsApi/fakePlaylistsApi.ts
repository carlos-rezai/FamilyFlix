import type { NewPlaylist, Playlist, PlaylistItemRef } from '@/types';
import { createdResponse, okResponse } from '../fakeResponse/fakeResponse';
import { makePlaylist, playlistDetailJson } from '../makePlaylist/makePlaylist';

/** One accepted `PUT /api/playlists/:id/items`. */
export interface PlaylistSave {
  id: string;
  items: PlaylistItemRef[];
}

/**
 * A `fetch` over playlists held in memory: it lists them, writes a list of
 * items and makes a playlist, whose id is `made`, accepting every one. A `GET`
 * of `reads`' own urls is answered with its body; anything else is refused.
 */
export function fakePlaylistsApi(
  playlists: Playlist[],
  reads: Record<string, unknown>
) {
  let stored = playlists;
  const saves: PlaylistSave[] = [];
  const made: NewPlaylist[] = [];

  const detail = (playlist: Playlist) =>
    playlistDetailJson(
      playlist,
      playlist.items.map(() => 'A title')
    );

  function answer(url: string, method: string, body: unknown): Response {
    if (method === 'GET' && url in reads) {
      return okResponse(reads[url]);
    }
    if (method === 'GET' && url === '/api/playlists') {
      return okResponse(stored.map(detail));
    }
    if (method === 'POST' && url === '/api/playlists') {
      const input = body as NewPlaylist;
      made.push(input);
      const playlist = makePlaylist({ id: 'made', ...input });
      stored = [...stored, playlist];
      return createdResponse(playlist);
    }
    const id = /^\/api\/playlists\/([^/]+)\/items$/.exec(url)?.[1];
    const before = stored.find((playlist) => playlist.id === id);
    if (method === 'PUT' && before !== undefined) {
      const { items } = body as { items: PlaylistItemRef[] };
      saves.push({ id: before.id, items });
      const after = { ...before, items };
      stored = stored.map((held) => (held === before ? after : held));
      return okResponse({ before, detail: detail(after) });
    }
    throw new Error(`Unexpected ${method} ${url}`);
  }

  return {
    /** Each save's playlist and whole list, in the order sent. */
    saves,
    /** Each `POST`'s body. */
    made,
    fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
      answer(
        String(input),
        init?.method ?? 'GET',
        init?.body === undefined ? null : JSON.parse(String(init.body))
      ),
  };
}
