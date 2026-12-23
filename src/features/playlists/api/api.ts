import { refusalSentence } from '@/api/refusalSentence/refusalSentence';
import type {
  NewPlaylist,
  Playlist,
  PlaylistDetail,
  PlaylistItemRef,
  PlaylistItemsAnswer,
  PlaylistSummary,
} from '@/types';

const PLAYLISTS_ENDPOINT = '/api/playlists';

const playlistEndpoint = (id: string) =>
  `${PLAYLISTS_ENDPOINT}/${encodeURIComponent(id)}`;

/** Every playlist, in the order made. Rejects on anything but a 2xx. */
export async function fetchPlaylists(): Promise<PlaylistSummary[]> {
  const response = await fetch(PLAYLISTS_ENDPOINT);
  if (!response.ok) {
    throw new Error(`GET ${PLAYLISTS_ENDPOINT} failed: ${response.status}`);
  }
  return (await response.json()) as PlaylistSummary[];
}

/**
 * One playlist, or `null` when it isn't there: an outcome the **Playlist
 * page** has words for, as `fetchMovie`'s 404 is.
 */
export async function fetchPlaylist(
  id: string
): Promise<PlaylistDetail | null> {
  const endpoint = playlistEndpoint(id);
  const response = await fetch(endpoint);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`GET ${endpoint} failed: ${response.status}`);
  }
  return (await response.json()) as PlaylistDetail;
}

/** Write a playlist's whole list of items. Rejects on anything but a 2xx. */
export async function savePlaylistItems(
  id: string,
  items: PlaylistItemRef[]
): Promise<PlaylistItemsAnswer> {
  const endpoint = `${playlistEndpoint(id)}/items`;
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
