import type { PlaylistCursor, QueueEntry } from '@/types';
import { playlistCursorOf } from '../playlistCursorOf/playlistCursorOf';

/**
 * Which entry of a **Playlist queue** the **Playlist cursor** is on, or `-1`
 * for a playlist not started: no cursor, or one whose item or episode is no
 * longer in the queue.
 */
export function queueIndexOf(
  queue: QueueEntry[],
  cursor: PlaylistCursor | null
): number {
  return queue.findIndex((entry) => {
    const { itemKey, episodeId } = playlistCursorOf(entry);
    return itemKey === cursor?.itemKey && episodeId === cursor.episodeId;
  });
}
