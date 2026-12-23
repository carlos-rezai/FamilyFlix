import type { ReactNode } from 'react';

import { PlaylistIcon } from '@/primitives';
import { spellCount } from '@/utils';
import { CircleToggle } from '../CircleToggle/CircleToggle';
import { Caret, Pill, PlaylistMenu } from './PlaylistButton.styles';

export interface PlaylistButtonProps {
  /**
   * Its shape: `round` stands beside a detail page's circles, `pill`, the
   * _Playlists ▾_, beside the **Season page**'s **Watched ▾**.
   */
  variant: 'round' | 'pill';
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
export function PlaylistButton({
  variant,
  inCount,
  children,
}: PlaylistButtonProps) {
  const inAny = inCount > 0;
  const label = inAny
    ? `In ${spellCount(inCount, 'playlist')}`
    : 'Add to playlist';

  if (variant === 'pill') {
    // It hangs over the episode rows, which a stray press would play.
    return (
      <PlaylistMenu
        shieldsPage
        trigger={(props) => (
          <Pill
            type="button"
            $on={inAny}
            aria-label={label}
            title={label}
            {...props}
          >
            <PlaylistIcon size={18} />
            Playlists
            <Caret aria-hidden="true">▾</Caret>
          </Pill>
        )}
      >
        {children}
      </PlaylistMenu>
    );
  }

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
