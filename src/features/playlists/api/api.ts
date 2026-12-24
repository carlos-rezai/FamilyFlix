import { postValue } from '@/api/postValue/postValue';
import { refusalSentence } from '@/api/refusalSentence/refusalSentence';
import type {
  NewPlaylist,
  Playlist,
  PlaylistItemRef,
  PlaylistItemsAnswer,
  PlaylistSummary,
} from '@/types';

const PLAYLISTS_ENDPOINT = '/api/playlists';

/** Every playlist, in the order made. Rejects on anything but a 2xx. */
export async function fetchPlaylists(): Promise<PlaylistSummary[]> {
  const response = await fetch(PLAYLISTS_ENDPOINT);
  if (!response.ok) {
    throw new Error(`GET ${PLAYLISTS_ENDPOINT} failed: ${response.status}`);
  }
  return (await response.json()) as PlaylistSummary[];
}

/** `PUT` a body as JSON. Rejects on anything but a 2xx. */
async function putJson(endpoint: string, body: unknown): Promise<Response> {
  const response = await fetch(endpoint, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`PUT ${endpoint} failed: ${response.status}`);
  }
  return response;
}

/** Write a playlist's whole list of items. Rejects on anything but a 2xx. */
export async function savePlaylistItems(
  id: string,
  items: PlaylistItemRef[]
): Promise<PlaylistItemsAnswer> {
  const endpoint = `${PLAYLISTS_ENDPOINT}/${encodeURIComponent(id)}/items`;
  const response = await putJson(endpoint, { items });
  return (await response.json()) as PlaylistItemsAnswer;
}

/**
 * Put a whole playlist back, for an _Undo_, a deleted one made again, answering
 * it as stored: a title deleted meanwhile is left out. Rejects on anything but
 * a 2xx.
 */
export async function restorePlaylist(whole: Playlist): Promise<Playlist> {
  const endpoint = `${PLAYLISTS_ENDPOINT}/${encodeURIComponent(whole.id)}`;
  const response = await putJson(endpoint, whole);
  return (await response.json()) as Playlist;
}

/**
 * Delete a playlist, answering it as it was, for `restorePlaylist` to make
 * again. Rejects on anything but a 2xx.
 */
export async function deletePlaylist(id: string): Promise<Playlist> {
  const endpoint = `${PLAYLISTS_ENDPOINT}/${encodeURIComponent(id)}`;
  const response = await fetch(endpoint, { method: 'DELETE' });
  if (!response.ok) {
    throw new Error(`DELETE ${endpoint} failed: ${response.status}`);
  }
  return ((await response.json()) as { before: Playlist }).before;
}

/**
 * Turn a playlist's **Loop** on or off, answering with what the route stored.
 * Rejects if the save did not succeed.
 */
export function savePlaylistLoop(id: string, loop: boolean): Promise<boolean> {
  return postValue(
    `${PLAYLISTS_ENDPOINT}/${encodeURIComponent(id)}/loop`,
    loop,
    (echoed): echoed is boolean => typeof echoed === 'boolean'
  );
}

/** A name in use, in the route's own sentence. */
interface NameRefused {
  ok: false;
  refusal: string;
}

/**
 * `POST` a body that names a playlist, answering the response. A `409`, a name
 * in use, resolves with the route's own sentence; any other failure rejects.
 */
async function postName(
  endpoint: string,
  body: unknown
): Promise<{ ok: true; response: Response } | NameRefused> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.status === 409) {
    const refusal = await refusalSentence(response);
    if (refusal !== null) {
      return { ok: false, refusal };
    }
  }
  if (!response.ok) {
    throw new Error(`POST ${endpoint} failed: ${response.status}`);
  }
  return { ok: true, response };
}

/** What a rename came to: the name stored, or the sentence it is refused by. */
export type PlaylistRenaming = { ok: true; name: string } | NameRefused;

/** Rename a playlist. Rejects as `postName` does. */
export async function renamePlaylist(
  id: string,
  name: string
): Promise<PlaylistRenaming> {
  const endpoint = `${PLAYLISTS_ENDPOINT}/${encodeURIComponent(id)}/name`;
  const answer = await postName(endpoint, { value: name });
  if (!answer.ok) {
    return answer;
  }
  const { value } = (await answer.response.json()) as { value: string };
  return { ok: true, name: value };
}

/**
 * What making a playlist came to: it, or the sentence its name is refused by.
 */
export type PlaylistCreation = { ok: true; playlist: Playlist } | NameRefused;

/** Make a playlist. Rejects as `postName` does. */
export async function createPlaylist(
  input: NewPlaylist
): Promise<PlaylistCreation> {
  const answer = await postName(PLAYLISTS_ENDPOINT, input);
  return answer.ok
    ? { ok: true, playlist: (await answer.response.json()) as Playlist }
    : answer;
}
