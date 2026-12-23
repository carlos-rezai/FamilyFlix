import { PlaylistIcon } from '@/primitives';
import type { PlaylistCardPlaylist } from '@/types';
import { openOnKey } from '@/utils';
import {
  Frame,
  Glyph,
  Meta,
  Name,
  Root,
  Scrim,
  Words,
} from './PlaylistCard.styles';

export interface PlaylistCardProps {
  playlist: PlaylistCardPlaylist;
  /** Open the **Playlist page**. */
  onOpen: () => void;
}

/**
 * The **Playlist card** (`mol.PlaylistCard`): a playlist in the Playlists
 * tab's grid, at the Poster card's size, lift and focus, its name over its
 * meta line at the foot. Presentational. A `div` with the button role, the
 * `PosterCard` precedent.
 */
export function PlaylistCard({ playlist, onOpen }: PlaylistCardProps) {
  const { name, meta } = playlist;

  return (
    <Root
      role="button"
      tabIndex={0}
      aria-label={`Playlist “${name}”, ${meta}`}
      onClick={onOpen}
      onKeyDown={openOnKey(onOpen)}
    >
      <Frame>
        <Glyph>
          <PlaylistIcon size={44} />
        </Glyph>
        <Scrim />
        <Words>
          <Name>{name}</Name>
          <Meta>{meta}</Meta>
        </Words>
      </Frame>
    </Root>
  );
}
