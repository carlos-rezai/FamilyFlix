import { useCallback, useRef, useState } from 'react';

import { useBrowseLoad } from '@/hooks/useBrowseLoad/useBrowseLoad';
import { useMarkUndo } from '@/hooks/useMarkUndo/useMarkUndo';
import type { Playlist, PlaylistItemRef, PlaylistSummary } from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';
import { fetchPlaylists, restorePlaylist, savePlaylistItems } from '../api/api';
import { addedNotice, removedNotice } from '../playlistNotice/playlistNotice';

/** One edit of a playlist, shown at once and saved in its turn. */
interface Edit {
  playlistId: string;
  /** The playlist's items as the edit leaves them. */
  apply: (items: PlaylistItemRef[]) => PlaylistItemRef[];
  /** Saves it over the items as stored, and answers what is stored then. */
  save: (stored: PlaylistItemRef[]) => Promise<Listed>;
}

/** All a menu needs of a playlist's read: one just made has no more yet. */
type Listed = Pick<PlaylistSummary, 'playlist'>;

/** A playlist as a title's menu lists it. */
export interface PlaylistTick {
  id: string;
  name: string;
  /** Whether it holds the title. */
  holds: boolean;
}

export interface PlaylistPresses {
  /** Every playlist, in the order made; none until the read lands. */
  ticks: PlaylistTick[];
  /**
   * Put the title in a playlist, or take it out: the tick's other side. Once
   * stored, an **Undo notice** offers to put the whole playlist back.
   */
  press: (tick: PlaylistTick) => void;
  /** List a playlist just made, which takes a standing **Undo notice** off. */
  addMade: (playlist: Playlist) => void;
}

const holds = (items: PlaylistItemRef[], item: PlaylistItemRef) =>
  items.some((held) => playlistItemKey(held) === playlistItemKey(item));

/** `items` after a press: added at the end, or taken out of its place. */
function afterPress(
  items: PlaylistItemRef[],
  item: PlaylistItemRef,
  add: boolean
): PlaylistItemRef[] {
  if (!add) {
    return items.filter(
      (held) => playlistItemKey(held) !== playlistItemKey(item)
    );
  }
  return holds(items, item) ? items : [...items, item];
}

/**
 * The playlists as one title's **Playlist button** ticks them. A press, or its
 * _Undo_, shows at once and its save waits for the one before it. What is shown
 * is what the server holds with the edits still out laid over it, so a refused
 * one is put back by being dropped, and the next save is worked out from the
 * list as stored. The saves go on after the page is left. A refused read lists
 * nothing, in silence.
 *
 * Only the latest edit can be undone, which is `useMarkUndo`'s to keep, by the
 * movie or the series: a standing _Undo_ outlasts a **Sideways move** to
 * another season, and still puts back the playlist it was raised for. `title`
 * is the title as a notice names it.
 */
export function usePlaylistPresses(
  item: PlaylistItemRef,
  title: string
): PlaylistPresses {
  const { data, setData, retry } = useBrowseLoad<Listed[]>(
    fetchPlaylists,
    'playlists'
  );
  const [waiting, setWaiting] = useState<Edit[]>([]);
  // What the server holds, for a save that outlives the render it began in.
  const stored = useRef<Listed[] | null>(null);
  stored.current = data;
  const lastSave = useRef<Promise<void>>(Promise.resolve());
  const startEdit = useMarkUndo(
    item.kind === 'movie' ? item.movieId : item.seriesId
  );

  const store = useCallback(
    (playlists: Listed[]) => {
      stored.current = playlists;
      setData(playlists);
    },
    [setData]
  );

  const save = async (edit: Edit): Promise<void> => {
    const { playlistId } = edit;
    const held = stored.current?.find(
      ({ playlist }) => playlist.id === playlistId
    );
    try {
      if (held !== undefined) {
        const saved = await edit.save(held.playlist.items);
        store(
          (stored.current ?? []).map((summary) =>
            summary.playlist.id === playlistId ? saved : summary
          )
        );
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

  const undo = (before: Playlist) =>
    run({
      playlistId: before.id,
      apply: () => before.items,
      save: async () => ({ playlist: await restorePlaylist(before) }),
    });

  const ticks = (data ?? []).map(({ playlist }) => ({
    id: playlist.id,
    name: playlist.name,
    holds: holds(
      waiting
        .filter(({ playlistId }) => playlistId === playlist.id)
        .reduce((items, edit) => edit.apply(items), playlist.items),
      item
    ),
  }));

  return {
    ticks,
    press: (tick) => {
      const add = !tick.holds;
      const apply = (items: PlaylistItemRef[]) => afterPress(items, item, add);
      const offerUndo = startEdit();
      run({
        playlistId: tick.id,
        apply,
        save: async (stored) => {
          const { before, detail } = await savePlaylistItems(
            tick.id,
            apply(stored)
          );
          const notice = add ? addedNotice : removedNotice;
          offerUndo(notice(title, before.name), () => undo(before));
          return detail;
        },
      });
    },
    addMade: (playlist) => {
      startEdit();
      const held = stored.current;
      if (held === null) {
        // Nothing read yet, or refused: a fresh read lists it with the rest.
        retry();
      } else if (!held.some((summary) => summary.playlist.id === playlist.id)) {
        store([...held, { playlist }]);
      }
    },
  };
}
