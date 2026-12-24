import type { PlaylistNameModalProps } from '@/components';
import type { PlaylistRenaming } from '../api/api';
import { usePlaylistName } from '../usePlaylistName/usePlaylistName';

export interface RenamePlaylistDialog {
  /** Open the name dialog on the present name. */
  start: (name: string) => void;
  /** What the **Playlist name modal** is drawn with. */
  modal: PlaylistNameModalProps;
}

/** _Rename_: the name dialog (`usePlaylistName`), whose save is `rename`'s. */
export function useRenamePlaylist(
  rename: (name: string) => Promise<PlaylistRenaming>
): RenamePlaylistDialog {
  const { start, modal } = usePlaylistName(rename);

  return { start, modal: { ...modal, mode: 'rename' } };
}
