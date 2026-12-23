import type { QueueEntry } from '@/types';
import { episodePlayPath } from '../episodePlayPath/episodePlayPath';
import { moviePath } from '../moviePath/moviePath';

/** The playlist and the item a player's address names. */
export interface PlaylistPlace {
  playlistId: string;
  itemKey: string;
}

/**
 * The player on one entry of a **Playlist queue**, as a route: the title's own
 * play route, `?playlist=<id>&item=<itemKey>`.
 */
export function playlistPlayPath(
  playlistId: string,
  { itemKey, playable: { kind, id } }: QueueEntry
): string {
  const path = kind === 'movie' ? `${moviePath(id)}/play` : episodePlayPath(id);
  const query = new URLSearchParams({ playlist: playlistId, item: itemKey });
  return `${path}?${query}`;
}

/** The place in a play route's query, or `null` outside a playlist. */
export function parsePlaylistPlace(
  params: URLSearchParams
): PlaylistPlace | null {
  const playlistId = params.get('playlist');
  const itemKey = params.get('item');
  return playlistId && itemKey ? { playlistId, itemKey } : null;
}
