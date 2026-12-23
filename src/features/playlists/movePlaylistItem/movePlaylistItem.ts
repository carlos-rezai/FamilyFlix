import type { PlaylistItemRef } from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';

/** Which way a row's _Move up_ or _Move down_ takes it. */
export type PlaylistMove = 'up' | 'down';

/**
 * A playlist's stored `items` with the one under `key` moved past its nearest
 * neighbour on screen, and landing directly on that one's far side. `shownKeys`
 * are the items drawn, in order: a hidden season between the two is stepped
 * past, and stays where it was. One with nowhere to go leaves the list alone.
 */
export function movePlaylistItem(
  items: PlaylistItemRef[],
  shownKeys: string[],
  key: string,
  move: PlaylistMove
): PlaylistItemRef[] {
  const at = shownKeys.indexOf(key);
  const neighbour =
    at === -1 ? undefined : shownKeys[move === 'up' ? at - 1 : at + 1];
  const moved = items.find((item) => playlistItemKey(item) === key);
  if (neighbour === undefined || moved === undefined) {
    return items;
  }
  return items
    .filter((item) => item !== moved)
    .flatMap((item) => {
      if (playlistItemKey(item) !== neighbour) {
        return [item];
      }
      return move === 'up' ? [moved, item] : [item, moved];
    });
}
