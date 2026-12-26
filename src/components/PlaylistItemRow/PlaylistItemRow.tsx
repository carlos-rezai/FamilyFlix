import { useState } from 'react';

import { useImageFallback } from '@/hooks/useImageFallback/useImageFallback';
import { useStillDrawn } from '@/hooks/useStillDrawn/useStillDrawn';
import { Artwork, MoreIcon } from '@/primitives';
import type { PlaylistItemRowItem, PlaylistRowMenuItem } from '@/types';
import { openOnKey, stopActivationKey } from '@/utils';
import {
  Body,
  Controls,
  Current,
  MoreButton,
  Position,
  Root,
  RowMenu,
  Sub,
  Tag,
  Thumb,
  Title,
} from './PlaylistItemRow.styles';
import { MenuItem } from '../Menu/Menu';

export interface PlaylistItemRowProps {
  item: PlaylistItemRowItem;
  /** What its ⋯ offers, in order: the feature's to decide. */
  menuItems: PlaylistRowMenuItem[];
  /** Open the title's own page. */
  onOpen: () => void;
}

/**
 * One title of a playlist (`mol.PlaylistItemRow`), in the Episode row's shape:
 * its position, its 16:9 picture (the **Backdrop**, else the gradient), the
 * title over its line, and its kind, then a ⋯. The row the playlist is on is
 * marked, with a third line that says so. Presentational. One control, named by
 * the title and the kind; the ⋯ is a tab stop of its own that never opens the
 * title. Until its menu's panel has gone the row stands above its neighbours.
 */
export function PlaylistItemRow({
  item,
  menuItems,
  onOpen,
}: PlaylistItemRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  // Held through the menu's Exit: its panel still lies over the rows below.
  const raised = useStillDrawn(menuOpen);
  const { position, title, sub, tag, currentLabel, g1, g2 } = item;
  const current = currentLabel !== null;
  const { url, onError } = useImageFallback(item.backdropUrl);

  return (
    <Root
      $current={current}
      $raised={raised}
      role="button"
      tabIndex={0}
      aria-label={`${title}, ${tag}`}
      onClick={onOpen}
      onKeyDown={openOnKey(onOpen)}
    >
      <Position $current={current}>{position}</Position>
      <Thumb>
        <Artwork url={url} image lazy g1={g1} g2={g2} onError={onError} />
      </Thumb>
      <Body>
        <Title>{title}</Title>
        {sub === '' ? null : <Sub>{sub}</Sub>}
        {currentLabel === null ? null : <Current>{currentLabel}</Current>}
      </Body>
      <Tag>{tag}</Tag>
      <Controls
        onClick={(event) => event.stopPropagation()}
        onKeyDown={stopActivationKey}
      >
        <RowMenu
          shieldsPage
          onOpenChange={setMenuOpen}
          trigger={(props) => (
            <MoreButton
              {...props}
              label={`More for ${title}`}
              title={`More for ${title}`}
              size={36}
            >
              <MoreIcon size={20} />
            </MoreButton>
          )}
        >
          {menuItems.map(({ label, disabled, onSelect }) => (
            <MenuItem key={label} disabled={disabled} onSelect={onSelect}>
              {label}
            </MenuItem>
          ))}
        </RowMenu>
      </Controls>
    </Root>
  );
}
