import type { PlaylistItemRef } from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';

/** Whether a playlist's `items` hold the title. */
export const holdsItem = (
  items: PlaylistItemRef[],
  item: PlaylistItemRef
): boolean =>
  items.some((held) => playlistItemKey(held) === playlistItemKey(item));

/** `items` after a press: added at the end, or taken out of its place. */
export function afterPress(
  items: PlaylistItemRef[],
  item: PlaylistItemRef,
  add: boolean
): PlaylistItemRef[] {
  if (!add) {
    return items.filter(
      (held) => playlistItemKey(held) !== playlistItemKey(item)
    );
  }
  return holdsItem(items, item) ? items : [...items, item];
}
