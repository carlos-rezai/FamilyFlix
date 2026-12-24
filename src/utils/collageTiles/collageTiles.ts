import type { PlaylistArt, PosterCollageTile } from '@/types';
import { gradientFromId } from '../gradientFromId/gradientFromId';
import { imageUrl } from '../imageUrl/imageUrl';

/** A playlist's art as the tiles its **Poster collage** draws, in order. */
export function collageTiles(collage: PlaylistArt[]): PosterCollageTile[] {
  return collage.map(({ titleId, posterPath }) => ({
    posterUrl: imageUrl(posterPath),
    ...gradientFromId(titleId),
  }));
}
