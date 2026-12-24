import type { PlaylistNameModalProps } from '@/components';
import type { Playlist, PlaylistItemRef } from '@/types';
import { createPlaylist, type PlaylistCreation } from '../api/api';
import { usePlaylistName } from '../usePlaylistName/usePlaylistName';

const FAILED = 'Couldn’t make the playlist. Try again.';

export interface NewPlaylistDialog {
  /** Open the name dialog, empty. */
  start: () => void;
  /** What the **Playlist name modal** is drawn with. */
  modal: PlaylistNameModalProps;
}

/**
 * _New playlist_: the name dialog (`usePlaylistName`), whose save makes a
 * playlist holding `items` and hands it to `onMade`.
 */
export function useNewPlaylist(
  onMade: (playlist: Playlist) => void,
  items: PlaylistItemRef[] = []
): NewPlaylistDialog {
  const { start, modal } = usePlaylistName(
    (name) =>
      createPlaylist({ name, items }).catch(
        (): PlaylistCreation => ({ ok: false, refusal: FAILED })
      ),
    ({ playlist }) => onMade(playlist)
  );

  return { start: () => start(''), modal: { ...modal, mode: 'create' } };
}
