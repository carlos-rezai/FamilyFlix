import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import type { ConfirmDialogProps } from '@/components';
import {
  useBrowseLoad,
  type BrowseLoadStatus,
} from '@/hooks/useBrowseLoad/useBrowseLoad';
import { useMarkUndo } from '@/hooks/useMarkUndo/useMarkUndo';
import { useRemoveFocus } from '@/hooks/useRemoveFocus/useRemoveFocus';
import { useShelves } from '@/features/library/useShelves/useShelves';
import type { Playlist, PlaylistSummary } from '@/types';
import { deletePlaylist, fetchPlaylists, restorePlaylist } from '../api/api';
import { deletedPlaylistOf } from '../deletedPlaylistState/deletedPlaylistState';
import { deletedNotice } from '../playlistNotice/playlistNotice';
import { useDeletePlaylist } from '../useDeletePlaylist/useDeletePlaylist';

export interface UsePlaylistGridResult {
  status: BrowseLoadStatus;
  /** With none made, nothing searched and no title held: the **Empty home**. */
  emptyHome: boolean;
  /** The playlists whose name the search finds, in the order made. */
  shown: PlaylistSummary[];
  /** How many there are, whatever the search. */
  count: number;
  retry: () => void;
  /** Whether every card holds a _Delete_. */
  editing: boolean;
  toggleEditing: () => void;
  /** Ask whether to delete a playlist, unless its delete is already out. */
  askDelete: (playlist: Playlist) => void;
  /** Holds a card's _Delete_ by its playlist's id, for the focus. */
  deleteRef: (id: string) => (button: HTMLButtonElement | null) => void;
  /** _New playlist_, which takes the focus once no card is left. */
  newRef: RefObject<HTMLButtonElement | null>;
  deleteModal: ConfirmDialogProps;
}

/**
 * The Playlists tab's read, its search, its edit mode and the deletes made in
 * it. A card goes once its delete is stored; one refused stays, in silence. A
 * delete raises an **Undo notice**, which makes the playlist again, and takes
 * the standing one off. The list is then read again, so that a read already out
 * can't land over it.
 *
 * With no playlist and nothing searched, `useShelves` tells the tab's own face
 * from the **Empty home**.
 *
 * A delete made on the **Playlist page** arrives in the location state: its
 * notice is raised here, and the state cleared, so a reload raises none.
 */
export function usePlaylistGrid(search: string): UsePlaylistGridResult {
  const { status, data, setData, retry } = useBrowseLoad(
    fetchPlaylists,
    'playlists'
  );
  const bare = data?.length === 0 && search === '';
  const shelves = useShelves(bare ? data : null, retry);
  const [hadCards, setHadCards] = useState(false);
  if (!hadCards && data !== null && data.length > 0) {
    setHadCards(true);
  }
  const [editing, setEditing] = useState(false);
  const startEdit = useMarkUndo('playlists');
  const navigate = useNavigate();
  const location = useLocation();
  const newRef = useRef<HTMLButtonElement>(null);
  /** The playlists whose delete is still out. */
  const leaving = useRef(new Set<string>());

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data ?? []).filter(({ playlist }) =>
      playlist.name.toLowerCase().includes(term)
    );
  }, [data, search]);
  const shownIds = useMemo(
    () => shown.map(({ playlist }) => playlist.id),
    [shown]
  );
  const { register, onPress } = useRemoveFocus(shownIds, newRef);

  // Edit ends with the last playlist, so one made again opens.
  if (editing && data?.length === 0) {
    setEditing(false);
  }

  const undo = useCallback(
    async (before: Playlist) => {
      try {
        await restorePlaylist(before);
        retry();
      } catch {
        // It stays deleted.
      }
    },
    [retry]
  );

  // After `useMarkUndo`'s own effect, which must be up to raise anything.
  // `StrictMode` runs the pair twice over one render: the first notice is taken
  // off with the first mount, and the state this render holds raises it again.
  const { state, pathname, search: query } = location;
  useEffect(() => {
    const before = deletedPlaylistOf(state);
    if (before === null) {
      return;
    }
    startEdit()(deletedNotice(before.name), () => void undo(before));
    navigate({ pathname, search: query }, { replace: true, state: null });
  }, [state, pathname, query, startEdit, undo, navigate]);

  const remove = async (id: string) => {
    const offerUndo = startEdit();
    leaving.current.add(id);
    try {
      const before = await deletePlaylist(id);
      onPress(id);
      setData(
        (held) => held?.filter(({ playlist }) => playlist.id !== id) ?? null
      );
      retry();
      offerUndo(deletedNotice(before.name), () => void undo(before));
    } catch {
      // The card is still there.
    } finally {
      leaving.current.delete(id);
    }
  };
  const { start, modal } = useDeletePlaylist((id) => void remove(id));

  return {
    // Nothing until the count answers, but for a tab whose last card has just
    // gone: it stays up, and _New playlist_ holds the focus.
    status: bare && shelves === 'asking' && !hadCards ? 'loading' : status,
    emptyHome: bare && shelves === 'none',
    shown,
    count: data?.length ?? 0,
    retry,
    editing,
    toggleEditing: () => setEditing(!editing),
    askDelete: (playlist) => {
      if (!leaving.current.has(playlist.id)) {
        start(playlist);
      }
    },
    deleteRef: register,
    newRef,
    deleteModal: modal,
  };
}
