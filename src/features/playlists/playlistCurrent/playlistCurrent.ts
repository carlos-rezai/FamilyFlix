import type { PlaylistDetail, QueueEntry } from '@/types';
import { formatEpisodeTag } from '@/utils';
import { queueEntryWord } from '@/utils/queueEntryWord/queueEntryWord';
import { queueIndexOf } from '@/utils/queueIndexOf/queueIndexOf';

/** Where a playlist is, as the **Playlist page** says it. */
export interface PlaylistCurrent {
  /** What the page's button plays. */
  entry: QueueEntry;
  /** _Resume · 3 of 9_, or _Play_ for a playlist not started. */
  playLabel: string;
  /** The line of the row that holds the entry: _Resume · S01E04_, _Up next_. */
  rowLabel: string;
}

/**
 * The entry a playlist is on, and the words for it. One whose **Playlist
 * cursor** isn't in the **Playlist queue** is not started, so it is on the
 * first entry; `null` while there is nothing to play.
 */
export function playlistCurrent({
  playlist: { cursor },
  queue,
}: PlaylistDetail): PlaylistCurrent | null {
  const index = queueIndexOf(queue, cursor);
  if (index === -1) {
    const [first] = queue;
    return first === undefined
      ? null
      : { entry: first, playLabel: 'Play', rowLabel: 'Up next' };
  }

  const entry = queue[index];
  const word = queueEntryWord(entry);
  return {
    entry,
    playLabel: `Resume · ${index + 1} of ${queue.length}`,
    rowLabel:
      entry.episode === null
        ? word
        : `${word} · ${formatEpisodeTag(entry.episode)}`,
  };
}
