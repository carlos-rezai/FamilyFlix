import { useRef, useState } from 'react';

import { fetchPlaylist } from '@/api/fetchPlaylist/fetchPlaylist';
import {
  useBrowseLoad,
  type BrowseLoadResult,
} from '@/hooks/useBrowseLoad/useBrowseLoad';
import { useMarkUndo } from '@/hooks/useMarkUndo/useMarkUndo';
import type {
  Playlist,
  PlaylistDetail,
  PlaylistItem,
  PlaylistRowMenuItem,
} from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';
import {
  restorePlaylist,
  savePlaylistItems,
  savePlaylistLoop,
} from '../api/api';
import {
  movePlaylistItem,
  type PlaylistMove,
} from '../movePlaylistItem/movePlaylistItem';
import {
  playlistItemName,
  removedNotice,
} from '../playlistNotice/playlistNotice';
import { withPlaylistItems } from '../withPlaylistItems/withPlaylistItems';

/** One edit of the playlist, shown at once and saved in its turn. */
interface Edit {
  /** The playlist as the edit leaves it. */
  apply: (detail: PlaylistDetail) => PlaylistDetail;
  /** Saves it over the playlist as stored, and answers what is stored then. */
  save: (stored: PlaylistDetail) => Promise<PlaylistDetail>;
}

export interface UsePlaylistDetailResult extends Pick<
  BrowseLoadResult<PlaylistDetail | null>,
  'status' | 'data' | 'retry'
> {
  /** Turn **Loop** on or off. */
  toggleLoop: () => void;
  /** What a row's ⋯ offers, in order. */
  menuItemsFor: (item: PlaylistItem) => PlaylistRowMenuItem[];
}

/**
 * The **Playlist page**'s read and the edits made on it, for one playlist: the
 * page mounts it afresh for another. `data` is `null` for a playlist that isn't
 * there.
 *
 * An edit shows at once and its save waits for the one before it, **Loop**'s
 * and an _Undo_'s included, since an _Undo_ writes the whole playlist. What is
 * shown is what the server holds with the edits still out laid over it, so a
 * refused one is put back, in silence, by being dropped. The saves go on after
 * the page is left. A remove, once stored, raises an **Undo notice**, and every
 * edit takes the standing one off.
 */
export function usePlaylistDetail(id: string): UsePlaylistDetailResult {
  const { status, data, setData, retry } = useBrowseLoad(
    () => fetchPlaylist(id),
    id
  );
  const [waiting, setWaiting] = useState<Edit[]>([]);
  // What the server holds, for a save that outlives the render it began in.
  const stored = useRef<PlaylistDetail | null>(null);
  stored.current = data;
  const lastSave = useRef<Promise<void>>(Promise.resolve());
  const startEdit = useMarkUndo(id);

  const shown =
    data === null
      ? null
      : waiting.reduce((detail, edit) => edit.apply(detail), data);

  const save = async (edit: Edit): Promise<void> => {
    try {
      if (stored.current !== null) {
        const saved = await edit.save(stored.current);
        stored.current = saved;
        setData(saved);
      }
    } catch {
      // Put back below, as the edit leaves the ones waiting.
    }
    setWaiting((edits) => edits.filter((other) => other !== edit));
  };

  const run = (edit: Edit) => {
    setWaiting((edits) => [...edits, edit]);
    lastSave.current = lastSave.current.then(() => save(edit));
  };

  /** Put the playlist back as it was, `was` being what the page drew then. */
  const undo = (before: Playlist, was: PlaylistDetail) =>
    run({
      apply: () => was,
      save: async () => {
        const playlist = await restorePlaylist(before);
        // Read again for its rows. Refused, it is still stored: the rows held
        // stand in for them.
        const read = await fetchPlaylist(id).catch(() => null);
        return read ?? { ...withPlaylistItems(was, playlist.items), playlist };
      },
    });

  const move = (key: string, direction: PlaylistMove) => {
    const apply = (detail: PlaylistDetail) =>
      withPlaylistItems(
        detail,
        movePlaylistItem(
          detail.playlist.items,
          detail.items.map((item) => item.key),
          key,
          direction
        )
      );
    startEdit();
    run({
      apply,
      save: async (held) =>
        (await savePlaylistItems(id, apply(held).playlist.items)).detail,
    });
  };

  const remove = (item: PlaylistItem) => {
    const apply = (detail: PlaylistDetail) =>
      withPlaylistItems(
        detail,
        detail.playlist.items.filter((ref) => playlistItemKey(ref) !== item.key)
      );
    const offerUndo = startEdit();
    run({
      apply,
      save: async (held) => {
        const { before, detail } = await savePlaylistItems(
          id,
          apply(held).playlist.items
        );
        offerUndo(removedNotice(playlistItemName(item), before.name), () =>
          undo(before, held)
        );
        return detail;
      },
    });
  };

  const toggleLoop = () => {
    const withLoop = (detail: PlaylistDetail, loop: boolean) => ({
      ...detail,
      playlist: { ...detail.playlist, loop },
    });
    const next = !shown?.playlist.loop;
    startEdit();
    run({
      apply: (detail) => withLoop(detail, next),
      save: async (held) => withLoop(held, await savePlaylistLoop(id, next)),
    });
  };

  const menuItemsFor = (item: PlaylistItem): PlaylistRowMenuItem[] => {
    const items = shown?.items ?? [];
    return [
      {
        label: 'Move up',
        disabled: item.key === items[0]?.key,
        onSelect: () => move(item.key, 'up'),
      },
      {
        label: 'Move down',
        disabled: item.key === items[items.length - 1]?.key,
        onSelect: () => move(item.key, 'down'),
      },
      { label: 'Remove from playlist', onSelect: () => remove(item) },
    ];
  };

  return { status, data: shown, retry, toggleLoop, menuItemsFor };
}
