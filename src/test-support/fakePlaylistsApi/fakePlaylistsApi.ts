import { act } from '@testing-library/react';

import type {
  NewPlaylist,
  Playlist,
  PlaylistItem,
  PlaylistItemRef,
  QueueEntry,
} from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';
import {
  conflictResponse,
  createdResponse,
  okResponse,
  serverErrorResponse,
} from '../fakeResponse/fakeResponse';
import { makePlaylist, playlistDetailJson } from '../makePlaylist/makePlaylist';
import { episodeEntry, movieEntry } from '../makeQueueEntry/makeQueueEntry';

/** One accepted `PUT /api/playlists/:id/items`. */
export interface PlaylistSave {
  id: string;
  items: PlaylistItemRef[];
}

/** One accepted `POST /api/playlists/:id/name`. */
export interface PlaylistRename {
  id: string;
  name: string;
}

/** A write sent while the api holds them, waiting for its answer. */
export interface HeldWrite {
  /** Its method and url: `PUT /api/playlists/p1/items`. */
  to: string;
  accept: () => Promise<void>;
  /** Refuses it, with a `500` unless told otherwise; nothing is written. */
  refuse: (response?: Response) => Promise<void>;
}

/** An item's place in the queue: a film, or the first episode of a show. */
function queueEntry(ref: PlaylistItemRef, title: string): QueueEntry {
  return ref.kind === 'movie'
    ? movieEntry(ref.movieId, title)
    : episodeEntry(
        playlistItemKey(ref),
        ref.kind === 'season' ? ref.season : 1,
        1
      );
}

/**
 * A `fetch` over playlists held in memory: it lists them and reads one, writes
 * a list of items, **Loop** or a name, deletes one, puts a whole playlist back,
 * a deleted one in its old spot by `createdAt`, and makes one, whose id is
 * `made`. A name another playlist has is a `409`. Every write is accepted at
 * once, or waits in `held` after `hold()`. A `GET` of `reads`' own urls is answered with its body; anything
 * else is refused. `library` says what is known of a title, by item key; a
 * season of 0 episodes is hidden, as the server hides it.
 */
export function fakePlaylistsApi(
  playlists: Playlist[],
  reads: Record<string, unknown> = {},
  library: Partial<Record<string, Partial<PlaylistItem>>> = {}
) {
  let stored = playlists;
  let holding = false;
  const deleted = new Set<string>();
  const saves: PlaylistSave[] = [];
  const renames: PlaylistRename[] = [];
  const restores: Playlist[] = [];
  const deletes: string[] = [];
  const made: NewPlaylist[] = [];
  const held: HeldWrite[] = [];

  const known = (ref: PlaylistItemRef) => library[playlistItemKey(ref)] ?? {};

  function detail(playlist: Playlist) {
    const shown = playlist.items.filter(
      (ref) => ref.kind !== 'season' || known(ref).episodeCount !== 0
    );
    const json = playlistDetailJson(
      { ...playlist, items: shown },
      shown.map(() => 'A title'),
      shown.map(known)
    );
    return {
      ...json,
      playlist,
      queue: json.items.map(({ ref, title }) => queueEntry(ref, title)),
    };
  }

  function replace(after: Playlist) {
    stored = stored.map((each) => (each.id === after.id ? after : each));
  }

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
    const [, id, part] =
      /^\/api\/playlists\/([^/]+)(?:\/(items|loop|name))?$/.exec(url) ?? [];
    const before = stored.find((playlist) => playlist.id === id);
    if (method === 'PUT' && id !== undefined && part === undefined) {
      const whole = body as Playlist;
      restores.push(whole);
      const after = {
        ...whole,
        items: whole.items.filter((ref) => !deleted.has(playlistItemKey(ref))),
      };
      if (before === undefined) {
        stored = [...stored, after].sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt)
        );
      } else {
        replace(after);
      }
      return okResponse(after);
    }
    if (before !== undefined) {
      if (method === 'GET' && part === undefined) {
        return okResponse(detail(before));
      }
      if (method === 'DELETE' && part === undefined) {
        deletes.push(before.id);
        stored = stored.filter((playlist) => playlist !== before);
        return okResponse({ before });
      }
      if (method === 'PUT' && part === 'items') {
        const { items } = body as { items: PlaylistItemRef[] };
        saves.push({ id: before.id, items });
        const after = { ...before, items };
        replace(after);
        return okResponse({ before, detail: detail(after) });
      }
      if (method === 'POST' && part === 'loop') {
        const { value } = body as { value: boolean };
        replace({ ...before, loop: value });
        return okResponse({ value });
      }
      if (method === 'POST' && part === 'name') {
        const value = (body as { value: string }).value.trim();
        const taken = stored.some(
          ({ id: other, name }) =>
            other !== id && name.toLowerCase() === value.toLowerCase()
        );
        if (taken) {
          return conflictResponse('You already have a playlist called that.');
        }
        renames.push({ id: before.id, name: value });
        replace({ ...before, name: value });
        return okResponse({ value });
      }
    }
    throw new Error(`Unexpected ${method} ${url}`);
  }

  function holdWrite(
    url: string,
    method: string,
    body: unknown
  ): Promise<Response> {
    return new Promise((resolve) => {
      const settle = (response: () => Response) =>
        act(async () => {
          held.splice(held.indexOf(write), 1);
          resolve(response());
          await new Promise((done) => setTimeout(done, 0));
        });
      const write: HeldWrite = {
        to: `${method} ${url}`,
        accept: () => settle(() => answer(url, method, body)),
        refuse: (response = serverErrorResponse()) => settle(() => response),
      };
      held.push(write);
    });
  }

  return {
    /** Each save's playlist and whole list, in the order accepted. */
    saves,
    /** Each new name, trimmed, in the order accepted. */
    renames,
    /** Each playlist sent whole, to be put back. */
    restores,
    /** The id of each playlist deleted, in the order accepted. */
    deletes,
    /** Each `POST`'s body. */
    made,
    /** A playlist as it is held now. */
    stored: (id: string) => stored.find((playlist) => playlist.id === id),
    /** The writes still waiting, after `hold()`. */
    held,
    /** From now on every write waits in `held`. */
    hold: () => {
      holding = true;
    },
    /** Accepts every write waiting, and those sent on their answers. */
    acceptAll: async () => {
      while (held.length > 0) {
        await held[0].accept();
      }
    },
    /** Deletes a title from the library, and so from every playlist. */
    deleteTitle: (key: string) => {
      deleted.add(key);
      stored = stored.map((playlist) => ({
        ...playlist,
        items: playlist.items.filter((ref) => playlistItemKey(ref) !== key),
      }));
    },
    fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body: unknown =
        init?.body === undefined ? null : JSON.parse(String(init.body));
      return holding && method !== 'GET'
        ? holdWrite(url, method, body)
        : answer(url, method, body);
    },
  };
}
