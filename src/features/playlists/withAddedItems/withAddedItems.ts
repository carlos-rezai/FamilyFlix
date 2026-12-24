import type { PlaylistDetail, PlaylistItem } from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';
import { withPlaylistItems } from '../withPlaylistItems/withPlaylistItems';

/**
 * A playlist's detail with `added` at its end, in their order, less those it
 * holds already. Each brings its own row: the server's come with the save.
 */
export function withAddedItems(
  detail: PlaylistDetail,
  added: PlaylistItem[]
): PlaylistDetail {
  const { items } = detail.playlist;
  const held = new Set(items.map(playlistItemKey));
  const fresh = added.filter(({ key }) => !held.has(key));
  return withPlaylistItems({ ...detail, items: [...detail.items, ...fresh] }, [
    ...items,
    ...fresh.map(({ ref }) => ref),
  ]);
}
