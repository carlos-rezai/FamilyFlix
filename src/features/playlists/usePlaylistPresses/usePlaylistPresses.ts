import { useCallback, useRef, useState } from 'react';

import { useBrowseLoad } from '@/hooks/useBrowseLoad/useBrowseLoad';
import type { Playlist, PlaylistItemRef, PlaylistSummary } from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';
import { fetchPlaylists, savePlaylistItems } from '../api/api';

/** One press on a playlist's row: the title put in it, or taken out. */
interface Press {
  playlistId: string;
  item: PlaylistItemRef;
  add: boolean;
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
  /** Put the title in a playlist, or take it out: the tick's other side. */
  press: (tick: PlaylistTick) => void;
  /** List a playlist just made. */
  addMade: (playlist: Playlist) => void;
}

const holds = (items: PlaylistItemRef[], item: PlaylistItemRef) =>
  items.some((held) => playlistItemKey(held) === playlistItemKey(item));

/** `items` after a press: added at the end, or taken out of its place. */
function afterPress(
  items: PlaylistItemRef[],
  { item, add }: Press
): PlaylistItemRef[] {
  if (!add) {
    return items.filter(
      (held) => playlistItemKey(held) !== playlistItemKey(item)
    );
  }
  return holds(items, item) ? items : [...items, item];
}

/**
 * The playlists as one title's **Playlist button** ticks them. A press shows at
 * once and its save, the whole list, waits for the one before it. What is shown
 * is what the server holds with the presses still out laid over it, so a
 * refused one is put back by being dropped, and the next save is worked out
 * from the list as stored. The saves go on after the page is left. A refused
 * read lists nothing, in silence.
 */
export function usePlaylistPresses(item: PlaylistItemRef): PlaylistPresses {
  const { data, setData, retry } = useBrowseLoad<Listed[]>(
    fetchPlaylists,
    'playlists'
  );
  const [waiting, setWaiting] = useState<Press[]>([]);
  // What the server holds, for a save that outlives the render it began in.
  const stored = useRef<Listed[] | null>(null);
  stored.current = data;
  const lastSave = useRef<Promise<void>>(Promise.resolve());

  const store = useCallback(
    (playlists: Listed[]) => {
      stored.current = playlists;
      setData(playlists);
    },
    [setData]
  );

  const save = async (press: Press): Promise<void> => {
    const { playlistId } = press;
    const held = stored.current?.find(
      ({ playlist }) => playlist.id === playlistId
    );
    try {
      if (held !== undefined) {
        const { detail } = await savePlaylistItems(
          playlistId,
          afterPress(held.playlist.items, press)
        );
        store(
          (stored.current ?? []).map((summary) =>
            summary.playlist.id === playlistId ? detail : summary
          )
        );
      }
    } catch {
      // Put back below, as the press leaves the ones waiting.
    }
    setWaiting((presses) => presses.filter((other) => other !== press));
  };

  const ticks = (data ?? []).map(({ playlist }) => ({
    id: playlist.id,
    name: playlist.name,
    holds: holds(
      waiting
        .filter(({ playlistId }) => playlistId === playlist.id)
        .reduce(afterPress, playlist.items),
      item
    ),
  }));

  return {
    ticks,
    press: (tick) => {
      const press = { playlistId: tick.id, item, add: !tick.holds };
      setWaiting((presses) => [...presses, press]);
      lastSave.current = lastSave.current.then(() => save(press));
    },
    addMade: (playlist) => {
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
