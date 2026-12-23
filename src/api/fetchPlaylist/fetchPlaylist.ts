import type { PlaylistDetail } from '@/types';

/**
 * One playlist, its **Playlist queue** included, or `null` when it isn't
 * there: an outcome the **Playlist page** has words for, as `fetchMovie`'s 404
 * is. Rejects on any other refusal.
 */
export async function fetchPlaylist(
  id: string
): Promise<PlaylistDetail | null> {
  const endpoint = `/api/playlists/${encodeURIComponent(id)}`;
  const response = await fetch(endpoint);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`GET ${endpoint} failed: ${response.status}`);
  }
  return (await response.json()) as PlaylistDetail;
}
