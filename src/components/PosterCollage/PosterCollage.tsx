import { Artwork } from '@/primitives';
import { useImageFallback } from '@/hooks/useImageFallback/useImageFallback';
import type { PosterCollageTile } from '@/types';
import { Root, Tile } from './PosterCollage.styles';

export interface PosterCollageProps {
  /** One to four titles, in order. */
  tiles: PosterCollageTile[];
  /** Each poster is a **Lazy poster**: a card in a long grid sets it. */
  lazy?: boolean;
  /** Set by `styled(PosterCollage)`: how a card zooms it. */
  className?: string;
}

/**
 * The **Poster collage**: a playlist's first titles' posters as one picture,
 * filling its frame. A title with no poster, or one that fails to load, draws
 * its **Gradient fallback**, without the Wordmark. Decorative: the card it
 * stands on is named.
 */
export function PosterCollage({
  tiles,
  lazy = false,
  className,
}: PosterCollageProps) {
  return (
    <Root className={className} $count={tiles.length}>
      {tiles.map((tile, index) => (
        <Tile key={index} $index={index} $count={tiles.length}>
          <TilePoster tile={tile} lazy={lazy} />
        </Tile>
      ))}
    </Root>
  );
}

function TilePoster({
  tile,
  lazy,
}: {
  tile: PosterCollageTile;
  lazy: boolean;
}) {
  const { url, onError } = useImageFallback(tile.posterUrl);
  return (
    <Artwork
      url={url}
      image
      lazy={lazy}
      g1={tile.g1}
      g2={tile.g2}
      onError={onError}
    />
  );
}
