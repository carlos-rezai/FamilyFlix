import type { PlaylistDetail, PlaylistItemRef } from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';

/**
 * A playlist's detail as the page draws it with `items` in place of its own,
 * before the server has answered: the rows, the **Playlist queue**, the count
 * and the length follow the new list, and the **Playlist cursor** goes with its
 * title. An item the detail has no row for, a hidden season, stays without one.
 */
export function withPlaylistItems(
  detail: PlaylistDetail,
  items: PlaylistItemRef[]
): PlaylistDetail {
  const keys = items.map(playlistItemKey);
  const rows = keys.flatMap(
    (key) => detail.items.find((row) => row.key === key) ?? []
  );
  const runtimes = rows.flatMap(({ runtimeMinutes }) => runtimeMinutes ?? []);
  const { cursor } = detail.playlist;
  return {
    ...detail,
    playlist: {
      ...detail.playlist,
      items,
      cursor: cursor !== null && keys.includes(cursor.itemKey) ? cursor : null,
    },
    items: rows,
    queue: keys.flatMap((key) =>
      detail.queue.filter(({ itemKey }) => itemKey === key)
    ),
    titleCount: rows.length,
    runtimeMinutes:
      runtimes.length === 0
        ? null
        : runtimes.reduce((total, minutes) => total + minutes, 0),
  };
}
