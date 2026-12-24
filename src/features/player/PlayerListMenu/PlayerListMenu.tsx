import { MenuHeading, MenuItem } from '@/components';
import { ListIcon } from '@/primitives';

import { ChromeIconButton } from '../PlayerControls/PlayerControls.styles';
import type { PlayerListSection } from '../playerList/playerList';
import { Root, RowLabel } from './PlayerListMenu.styles';

export interface PlayerListMenuProps {
  /** The button's name, label and tooltip alike: _Episodes_ or _Playlist_. */
  name: string;
  /** What can be played from here; empty until it lands. */
  sections: PlayerListSection[];
  /**
   * Told whenever the menu opens or shuts: an open menu holds the **Chrome**
   * up, and the chrome is the screen's to hold, not this component's.
   */
  onOpenChange: (open: boolean) => void;
}

/**
 * The **Player list**: the round 44px chrome button, and the menu it opens
 * upward from its left edge, the title playing marked and in view.
 *
 * Disabled rather than absent with fewer than two titles, which is also how it
 * stands until the list lands. The title playing only shuts the menu, so no
 * source of rows has to say so.
 *
 * The headings and rows are handed to `Menu` as one flat list, since it counts
 * its direct children.
 */
export function PlayerListMenu({
  name,
  sections,
  onOpenChange,
}: PlayerListMenuProps) {
  const titles = sections.reduce((sum, { rows }) => sum + rows.length, 0);

  return (
    <Root
      align="left"
      onOpenChange={onOpenChange}
      trigger={(props) => (
        <ChromeIconButton
          {...props}
          label={name}
          title={name}
          size={44}
          disabled={titles < 2}
        >
          <ListIcon size={22} />
        </ChromeIconButton>
      )}
    >
      {sections.flatMap(({ heading, rows }) => [
        heading === null ? null : (
          <MenuHeading key={`heading:${heading}`}>{heading}</MenuHeading>
        ),
        ...rows.map(({ key, label, playing, play }) => (
          <MenuItem
            key={`row:${key}`}
            selected={playing}
            onSelect={() => {
              if (!playing) {
                play();
              }
            }}
          >
            <RowLabel>{label}</RowLabel>
          </MenuItem>
        )),
      ])}
    </Root>
  );
}
