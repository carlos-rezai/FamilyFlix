import type { PlaylistCursor, QueueEntry } from '@/types';

/** The **Playlist cursor** that is on one entry of a **Playlist queue**. */
export function playlistCursorOf({
  itemKey,
  playable: { kind, id },
}: QueueEntry): PlaylistCursor {
  return { itemKey, episodeId: kind === 'episode' ? id : null };
}
