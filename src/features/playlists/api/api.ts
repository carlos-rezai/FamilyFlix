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

/** Write a playlist's whole list of items. Rejects on anything but a 2xx. */
export async function savePlaylistItems(
  id: string,
  items: PlaylistItemRef[]
): Promise<PlaylistItemsAnswer> {
  const endpoint = `${PLAYLISTS_ENDPOINT}/${encodeURIComponent(id)}/items`;
  const response = await fetch(endpoint, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });
  if (!response.ok) {
    throw new Error(`PUT ${endpoint} failed: ${response.status}`);
  }
  return (await response.json()) as PlaylistItemsAnswer;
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

/** What making a playlist came to: it, or the sentence its name is refused by. */
export type PlaylistCreation =
  | { ok: true; playlist: Playlist }
  | { ok: false; refusal: string };

/**
 * Make a playlist. A `409`, a name in use, resolves with the route's own
 * sentence; any other failure rejects.
 */
export async function createPlaylist(
  input: NewPlaylist
): Promise<PlaylistCreation> {
  const response = await fetch(PLAYLISTS_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (response.status === 409) {
    const refusal = await refusalSentence(response);
    if (refusal !== null) {
      return { ok: false, refusal };
    }
  }
  if (!response.ok) {
    throw new Error(`POST ${PLAYLISTS_ENDPOINT} failed: ${response.status}`);
  }
  return { ok: true, playlist: (await response.json()) as Playlist };
}
