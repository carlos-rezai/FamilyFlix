import type { KeyboardEvent, MouseEvent, Ref } from 'react';

import { BinIcon, PlaylistIcon } from '@/primitives';
import type { PlaylistCardPlaylist } from '@/types';
import { openOnKey, stopActivationKey } from '@/utils';
import { PlaylistTag } from '../PlaylistTag/PlaylistTag';
import { PosterCollage } from '../PosterCollage/PosterCollage';
import {
  DeleteButton,
  Frame,
  Glyph,
  Meta,
  Name,
  Root,
  Scrim,
  TagCorner,
  Words,
} from './PlaylistCard.styles';

export interface PlaylistCardProps {
  playlist: PlaylistCardPlaylist;
  /** Open the **Playlist page**. */
  onOpen: () => void;
  /**
   * Whether the tab is in its edit mode: the card is inert but for _Delete_.
   */
  editing?: boolean;
  /** _Delete_ was pressed. Only raised while `editing`. */
  onRemove?: () => void;
  /** _Delete_ itself, for the grid to focus. */
  removeRef?: Ref<HTMLButtonElement>;
}

/**
 * The **Playlist card** (`mol.PlaylistCard`): a playlist in the Playlists
 * tab's grid, at the Poster card's size, lift and focus: its **Poster
 * collage**, or the playlist's icon while it is empty, under the **Playlist
 * tag**, and its name over its meta line at the foot. Presentational. A `div` with the button role, the
 * `PosterCard` precedent. While `editing` it drops all of that and never opens,
 * and _Delete_, at the top right, is its only control, as `ContinueCard` does.
 */
export function PlaylistCard({
  playlist,
  onOpen,
  editing = false,
  onRemove,
  removeRef,
}: PlaylistCardProps) {
  const { name, meta, loop, collage } = playlist;

  const handleRemove = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onRemove?.();
  };

  const handleRemoveKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    stopActivationKey(event);
    // The next card's Delete takes the focus under a key still held, and each
    // repeat would click it: one press asks of one playlist.
    if (event.key === 'Enter' && event.repeat) {
      event.preventDefault();
    }
  };

  const opening = editing
    ? {}
    : {
        role: 'button',
        tabIndex: 0,
        'aria-label': `Playlist “${name}”, ${meta}`,
        onClick: onOpen,
        onKeyDown: openOnKey(onOpen),
      };

  return (
    <Root {...opening} $editing={editing}>
      <Frame $editing={editing}>
        {collage.length === 0 ? (
          <Glyph>
            <PlaylistIcon size={44} />
          </Glyph>
        ) : (
          <PosterCollage tiles={collage} lazy />
        )}
        <Scrim />
        <TagCorner>
          <PlaylistTag loop={loop} />
        </TagCorner>
        {editing && (
          <DeleteButton
            ref={removeRef}
            label={`Delete “${name}”`}
            title="Delete playlist"
            size={40}
            onClick={handleRemove}
            onKeyDown={handleRemoveKey}
          >
            <BinIcon size={18} />
          </DeleteButton>
        )}
        <Words>
          <Name>{name}</Name>
          <Meta>{meta}</Meta>
        </Words>
      </Frame>
    </Root>
  );
}
