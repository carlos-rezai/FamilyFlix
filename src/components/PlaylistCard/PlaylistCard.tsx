import { PlaylistIcon } from '@/primitives';
import type { PlaylistCardPlaylist } from '@/types';
import { openOnKey } from '@/utils';
import { PlaylistTag } from '../PlaylistTag/PlaylistTag';
import { PosterCollage } from '../PosterCollage/PosterCollage';
import {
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
}

/**
 * The **Playlist card** (`mol.PlaylistCard`): a playlist in the Playlists
 * tab's grid, at the Poster card's size, lift and focus: its **Poster
 * collage**, or the playlist's icon while it is empty, under the **Playlist
 * tag**, and its name over its meta line at the foot. Presentational. A `div` with the button role, the
 * `PosterCard` precedent.
 */
export function PlaylistCard({ playlist, onOpen }: PlaylistCardProps) {
  const { name, meta, loop, collage } = playlist;

  return (
    <Root
      role="button"
      tabIndex={0}
      aria-label={`Playlist “${name}”, ${meta}`}
      onClick={onOpen}
      onKeyDown={openOnKey(onOpen)}
    >
      <Frame>
        {collage.length === 0 ? (
          <Glyph>
            <PlaylistIcon size={44} />
          </Glyph>
        ) : (
          <PosterCollage tiles={collage} />
        )}
        <Scrim />
        <TagCorner>
          <PlaylistTag loop={loop} />
        </TagCorner>
        <Words>
          <Name>{name}</Name>
          <Meta>{meta}</Meta>
        </Words>
      </Frame>
    </Root>
  );
}
