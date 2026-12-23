import { useNavigate } from 'react-router-dom';

import {
  MenuDivider,
  MenuItem,
  PlaylistButton,
  PlaylistNameModal,
  type PlaylistButtonProps,
} from '@/components';
import { useActionNotice } from '@/hooks/useActionNotice/useActionNotice';
import type { PlaylistItemRef } from '@/types';
import { playlistPath } from '@/utils';
import { addedNotice } from '../playlistNotice/playlistNotice';
import { useNewPlaylist } from '../useNewPlaylist/useNewPlaylist';
import { usePlaylistPresses } from '../usePlaylistPresses/usePlaylistPresses';

export interface AddToPlaylistProps {
  /** The title the button puts in playlists. */
  item: PlaylistItemRef;
  /** The title as a notice names it. */
  title: string;
  /** The button's shape; `round` by default. */
  variant?: PlaylistButtonProps['variant'];
}

/**
 * The **Playlist button** as a title's page places it: a row for each playlist,
 * ticked when it holds the title, whose press adds or removes it, its notice
 * offering _Undo_; then _New
 * playlist…_, which makes one holding it and stays on the page, its notice
 * offering _Open_.
 */
export function AddToPlaylist({
  item,
  title,
  variant = 'round',
}: AddToPlaylistProps) {
  const navigate = useNavigate();
  const { ticks, press, addMade } = usePlaylistPresses(item, title);
  const { raise } = useActionNotice('Open');
  const { start, modal } = useNewPlaylist(
    (playlist) => {
      addMade(playlist);
      raise(addedNotice(title, playlist.name), () =>
        navigate(playlistPath(playlist.id))
      );
    },
    [item]
  );

  return (
    <>
      <PlaylistButton
        variant={variant}
        inCount={ticks.filter(({ holds }) => holds).length}
      >
        {ticks.map((tick) => (
          <MenuItem
            key={tick.id}
            checked={tick.holds}
            onSelect={() => press(tick)}
          >
            {tick.name}
          </MenuItem>
        ))}
        {ticks.length === 0 ? null : <MenuDivider />}
        <MenuItem onSelect={start}>New playlist…</MenuItem>
      </PlaylistButton>
      <PlaylistNameModal {...modal} />
    </>
  );
}
