import type { ReactNode } from 'react';

import { PlaylistIcon } from '@/primitives';
import { spellCount } from '@/utils';
import { CircleToggle } from '../CircleToggle/CircleToggle';
import { PlaylistMenu } from './PlaylistButton.styles';

export interface PlaylistButtonProps {
  /** Its shape: `round` stands beside a detail page's circles. */
  variant: 'round';
  /** How many playlists hold the title. */
  inCount: number;
  /** The menu's rows: `MenuItem`s, and a `MenuDivider`. */
  children: ReactNode;
}

/**
 * The **Playlist button** (`mol.PlaylistButton`): opens the menu that puts a
 * title in playlists. In the accent once any holds it, and its name says how
 * many do. Presentational: the caller reads the playlists and owns the presses.
 */
export function PlaylistButton({ inCount, children }: PlaylistButtonProps) {
  const inAny = inCount > 0;
  const label = inAny
    ? `In ${spellCount(inCount, 'playlist')}`
    : 'Add to playlist';

  return (
    <PlaylistMenu
      align="left"
      trigger={(props) => (
        <CircleToggle on={inAny} label={label} {...props}>
          <PlaylistIcon size={24} />
        </CircleToggle>
      )}
    >
      {children}
    </PlaylistMenu>
  );
}
