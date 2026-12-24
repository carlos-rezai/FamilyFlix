import { useEffect, useRef } from 'react';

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
import { playlistItemKey } from '@/utils';
import {
  deletePlaylist,
  renamePlaylist,
  restorePlaylist,
  savePlaylistItems,
  savePlaylistLoop,
  type PlaylistRenaming,
} from '../api/api';
import { afterPress, holdsItem } from '../afterPress/afterPress';
import {
  movePlaylistItem,
  type PlaylistMove,
} from '../movePlaylistItem/movePlaylistItem';
import {
  addedCountNotice,
  playlistItemName,
  removedNotice,
} from '../playlistNotice/playlistNotice';
import { useOrderedEdits } from '../useOrderedEdits/useOrderedEdits';
import { withAddedItems } from '../withAddedItems/withAddedItems';
import { withPlaylistItems } from '../withPlaylistItems/withPlaylistItems';

const RENAME_FAILED = 'Couldn’t rename the playlist. Try again.';

/** What an edit that shows nothing before it is stored makes of the page. */
const unchanged = (detail: PlaylistDetail) => detail;

const withLoop = (detail: PlaylistDetail, loop: boolean): PlaylistDetail => ({
  ...detail,
  playlist: { ...detail.playlist, loop },
});

export interface UsePlaylistDetailResult extends Pick<
  BrowseLoadResult<PlaylistDetail | null>,
  'status' | 'data' | 'retry'
> {
  /** Turn **Loop** on or off. */
  toggleLoop: () => void;
  /** Give the playlist another name, and say what came of it. Never rejects. */
  rename: (name: string) => Promise<PlaylistRenaming>;
  /**
   * Delete the playlist, and hand it as it was to `onDeleted`, unless the page
   * has been left by then. A refusal says nothing.
   */
  remove: (onDeleted: (before: Playlist) => void) => void;
  /** Whether the playlist holds the title, a hidden season included. */
  holds: (item: PlaylistItem) => boolean;
  /** Put a title in at the end, or take it out: an _Add_ toggle's press. */
  toggleItem: (item: PlaylistItem) => void;
  /** Put titles in at the end, in one save with one **Undo notice**. */
  addItems: (items: PlaylistItem[]) => void;
  /** What a row's ⋯ offers, in order. */
  menuItemsFor: (item: PlaylistItem) => PlaylistRowMenuItem[];
}

/**
 * The **Playlist page**'s read and the edits made on it, for one playlist: the
 * page mounts it afresh for another. `data` is `null` for a playlist that isn't
 * there.
 *
 * Every edit is saved in its turn (`useOrderedEdits`), **Loop**'s and an
 * _Undo_'s included, since an _Undo_ writes the whole playlist. A remove, once
 * stored, raises an **Undo notice**, as an added **Pick** does, and every edit
 * takes the standing one off. An _Add_ toggle raises none: pressed again, it is
 * its own undo. A rename alone shows only once stored, since its dialog stands
 * over the page until then and says why one is refused. So does a delete, whose
 * _Undo_ is the Playlists tab's to raise; an edit waiting behind it is dropped.
 */
export function usePlaylistDetail(id: string): UsePlaylistDetailResult {
  const { status, data, setData, retry } = useBrowseLoad(
    () => fetchPlaylist(id),
    id
  );
  const { shown, run, close } = useOrderedEdits(data, setData);
  const startEdit = useMarkUndo(id);
  const onPage = useRef(false);
  useEffect(() => {
    onPage.current = true;
    return () => {
      onPage.current = false;
    };
  }, []);

  /** Put the playlist back as it was, `was` being what the page drew then. */
  const undo = (before: Playlist, was: PlaylistDetail) =>
    void run({
      apply: () => was,
      save: async () => {
        const playlist = await restorePlaylist(before);
        // Read again for its rows. Refused, it is still stored: the rows held
        // stand in for them.
        const read = await fetchPlaylist(id).catch(() => null);
        const back = read ?? {
          ...withPlaylistItems(was, playlist.items),
          playlist,
        };
        return () => back;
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
    void run({
      apply,
      save: async (held) => {
        const { detail } = await savePlaylistItems(
          id,
          apply(held).playlist.items
        );
        return () => detail;
      },
    });
  };

  const removeItem = (item: PlaylistItem) => {
    const apply = (detail: PlaylistDetail) =>
      withPlaylistItems(
        detail,
        detail.playlist.items.filter((ref) => playlistItemKey(ref) !== item.key)
      );
    const offerUndo = startEdit();
    void run({
      apply,
      save: async (held) => {
        const { before, detail } = await savePlaylistItems(
          id,
          apply(held).playlist.items
        );
        offerUndo(removedNotice(playlistItemName(item), before.name), () =>
          undo(before, held)
        );
        return () => detail;
      },
    });
  };

  const holds = (item: PlaylistItem) =>
    holdsItem(shown?.playlist.items ?? [], item.ref);

  const toggleItem = (item: PlaylistItem) => {
    const add = !holds(item);
    // The title's own row goes in with it: the server's comes with the save.
    const apply = (detail: PlaylistDetail) =>
      withPlaylistItems(
        detail.items.some((row) => row.key === item.key)
          ? detail
          : { ...detail, items: [...detail.items, item] },
        afterPress(detail.playlist.items, item.ref, add)
      );
    startEdit();
    void run({
      apply,
      save: async (held) => {
        const { detail } = await savePlaylistItems(
          id,
          apply(held).playlist.items
        );
        return () => detail;
      },
    });
  };

  const addItems = (items: PlaylistItem[]) => {
    const apply = (detail: PlaylistDetail) => withAddedItems(detail, items);
    const offerUndo = startEdit();
    void run({
      apply,
      save: async (held) => {
        const next = apply(held).playlist.items;
        const { before, detail } = await savePlaylistItems(id, next);
        const count = next.length - held.playlist.items.length;
        // None, when an edit refused meanwhile had left them all in.
        if (count > 0) {
          offerUndo(addedCountNotice(count, before.name), () =>
            undo(before, held)
          );
        }
        return () => detail;
      },
    });
  };

  const toggleLoop = () => {
    const next = !shown?.playlist.loop;
    startEdit();
    void run({
      apply: (detail) => withLoop(detail, next),
      save: async () => {
        const saved = await savePlaylistLoop(id, next);
        return (held) => withLoop(held, saved);
      },
    });
  };

  const rename = async (name: string): Promise<PlaylistRenaming> => {
    let renaming: PlaylistRenaming = { ok: false, refusal: RENAME_FAILED };
    startEdit();
    await run({
      apply: unchanged,
      save: async () => {
        const answer = await renamePlaylist(id, name);
        renaming = answer;
        return answer.ok
          ? (held) => ({
              ...held,
              playlist: { ...held.playlist, name: answer.name },
            })
          : unchanged;
      },
    });
    return renaming;
  };

  const remove = (onDeleted: (before: Playlist) => void) => {
    startEdit();
    void run({
      apply: unchanged,
      save: async () => {
        const before = await deletePlaylist(id);
        close();
        if (onPage.current) {
          onDeleted(before);
        }
        return unchanged;
      },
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
      { label: 'Remove from playlist', onSelect: () => removeItem(item) },
    ];
  };

  return {
    status,
    data: shown,
    retry,
    toggleLoop,
    rename,
    remove,
    holds,
    toggleItem,
    addItems,
    menuItemsFor,
  };
}
