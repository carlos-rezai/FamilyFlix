import type { PlaylistCardPlaylist, PlaylistSummary } from '@/types';
import { gradientFromId, imageUrl } from '@/utils';
import { playlistMeta } from '../playlistMeta/playlistMeta';

/** Maps a playlist, as the tab's read lists it, to its **Playlist card**. */
export function playlistCard(summary: PlaylistSummary): PlaylistCardPlaylist {
  return {
    name: summary.playlist.name,
    meta: playlistMeta(summary),
    loop: summary.playlist.loop,
    collage: summary.collage.map(({ titleId, posterPath }) => ({
      posterUrl: imageUrl(posterPath),
      ...gradientFromId(titleId),
    })),
  };
}
