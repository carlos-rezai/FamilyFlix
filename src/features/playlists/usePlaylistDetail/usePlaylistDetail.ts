import { useCallback } from 'react';

import { fetchPlaylist } from '@/api/fetchPlaylist/fetchPlaylist';
import {
  useBrowseLoad,
  type BrowseLoadResult,
} from '@/hooks/useBrowseLoad/useBrowseLoad';
import {
  useOptimisticEdit,
  type EditRecord,
} from '@/hooks/useOptimisticEdit/useOptimisticEdit';
import type { Playlist, PlaylistDetail } from '@/types';
import { savePlaylistLoop } from '../api/api';

export interface UsePlaylistDetailResult extends Pick<
  BrowseLoadResult<PlaylistDetail | null>,
  'status' | 'data' | 'retry'
> {
  /** Turn **Loop** on or off: shown at once, put back in silence if refused. */
  toggleLoop: () => void;
}

/**
 * The **Playlist page**'s read and the edits made on it. `data` is `null` for a
 * playlist that isn't there.
 */
export function usePlaylistDetail(id: string): UsePlaylistDetailResult {
  const { status, data, setData, retry } = useBrowseLoad(
    () => fetchPlaylist(id),
    id
  );

  // By id, so a save answering after the page has moved on to another playlist
  // writes nothing into that one.
  const editPlaylist = useCallback<EditRecord<Playlist>>(
    (update) =>
      setData((held) =>
        held?.playlist.id === id
          ? { ...held, playlist: update(held.playlist) }
          : held
      ),
    [id, setData]
  );
  const playlist = data?.playlist ?? null;
  const edit = useOptimisticEdit(playlist, editPlaylist);

  const toggleLoop = () =>
    edit({
      next: !playlist?.loop,
      capture: ({ loop }) => loop,
      apply: (current, loop) => ({ ...current, loop }),
      restore: (current, loop) => ({ ...current, loop }),
      save: savePlaylistLoop,
    });

  return { status, data, retry, toggleLoop };
}
