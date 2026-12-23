import type { PlaylistItemRef } from '@/types';

/**
 * A **Playlist item**'s key: `movie:<id>`, `series:<id>` or
 * `season:<id>:<n>`. What tells one item from another, so a series and one of
 * its seasons are two.
 */
export function playlistItemKey(item: PlaylistItemRef): string {
  switch (item.kind) {
    case 'movie':
      return `movie:${item.movieId}`;
    case 'series':
      return `series:${item.seriesId}`;
    case 'season':
      return `season:${item.seriesId}:${item.season}`;
  }
}
