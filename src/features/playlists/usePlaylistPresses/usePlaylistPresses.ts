import { useBrowseLoad } from '@/hooks/useBrowseLoad/useBrowseLoad';
import { useMarkUndo } from '@/hooks/useMarkUndo/useMarkUndo';
import type { Playlist, PlaylistItemRef, PlaylistSummary } from '@/types';
import { fetchPlaylists, restorePlaylist, savePlaylistItems } from '../api/api';
import { afterPress, holdsItem } from '../afterPress/afterPress';
import { addedNotice, removedNotice } from '../playlistNotice/playlistNotice';
import { useOrderedEdits } from '../useOrderedEdits/useOrderedEdits';

/** All a menu needs of a playlist's read: one just made has no more yet. */
type Listed = Pick<PlaylistSummary, 'playlist'>;

/** The playlists with the one under `id` changed, the others as they were. */
const withListed = (
  playlists: Listed[],
  id: string,
  change: (listed: Listed) => Listed
): Listed[] =>
  playlists.map((listed) =>
    listed.playlist.id === id ? change(listed) : listed
  );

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

/**
 * The playlists as one title's **Playlist button** ticks them. A press, or its
 * _Undo_, is saved in its turn (`useOrderedEdits`), over the playlist it names
 * alone. A refused read lists nothing, in silence.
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
  const { shown, run } = useOrderedEdits(data, setData);
  const startEdit = useMarkUndo(
    item.kind === 'movie' ? item.movieId : item.seriesId
  );

  /**
   * Edit one playlist's items: what the edit makes of them, and its save over
   * them as stored, answering the playlist as it is then.
   */
  const editItems = (
    id: string,
    apply: (items: PlaylistItemRef[]) => PlaylistItemRef[],
    save: (stored: PlaylistItemRef[]) => Promise<Listed>
  ) =>
    void run({
      apply: (playlists) =>
        withListed(playlists, id, ({ playlist }) => ({
          playlist: { ...playlist, items: apply(playlist.items) },
        })),
      save: async (stored) => {
        const held = stored.find(({ playlist }) => playlist.id === id);
        if (held === undefined) {
          return (playlists) => playlists;
        }
        const saved = await save(held.playlist.items);
        return (playlists) => withListed(playlists, id, () => saved);
      },
    });

  const undo = (before: Playlist) =>
    editItems(
      before.id,
      () => before.items,
      async () => ({ playlist: await restorePlaylist(before) })
    );

  const ticks = (shown ?? []).map(({ playlist }) => ({
    id: playlist.id,
    name: playlist.name,
    holds: holdsItem(playlist.items, item),
  }));

  return {
    ticks,
    press: (tick) => {
      const add = !tick.holds;
      const apply = (items: PlaylistItemRef[]) => afterPress(items, item, add);
      const offerUndo = startEdit();
      editItems(tick.id, apply, async (stored) => {
        const { before, detail } = await savePlaylistItems(
          tick.id,
          apply(stored)
        );
        const notice = add ? addedNotice : removedNotice;
        offerUndo(notice(title, before.name), () => undo(before));
        return detail;
      });
    },
    addMade: (playlist) => {
      startEdit();
      if (data === null) {
        // Nothing read yet, or refused: a fresh read lists it with the rest.
        retry();
        return;
      }
      setData((held) =>
        held === null ||
        held.some((listed) => listed.playlist.id === playlist.id)
          ? held
          : [...held, { playlist }]
      );
    },
  };
}
