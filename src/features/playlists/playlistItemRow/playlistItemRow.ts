import type { PlaylistItem, PlaylistItemRowItem } from '@/types';
import {
  gradientFromId,
  imageUrl,
  moviePath,
  seasonPath,
  seriesPath,
  spellCount,
  toRuntimeLabel,
} from '@/utils';

/** What a row is tagged, the facts its line leads with, and where it opens. */
function kindOf({ ref, year, seasonCount, episodeCount }: PlaylistItem): {
  tag: string;
  facts: Array<string | null>;
  path: string;
} {
  const seasons =
    seasonCount === null ? null : spellCount(seasonCount, 'season');
  const episodes =
    episodeCount === null ? null : spellCount(episodeCount, 'episode');
  switch (ref.kind) {
    case 'movie':
      return {
        tag: 'Movie',
        facts: [year === null ? null : String(year)],
        path: moviePath(ref.movieId),
      };
    case 'series':
      return {
        tag: 'Series',
        facts: [seasons, episodes],
        path: seriesPath(ref.seriesId),
      };
    case 'season':
      return {
        tag: `Season ${ref.season}`,
        facts: [episodes],
        path: seasonPath(ref.seriesId, ref.season),
      };
  }
}

/**
 * Maps the **Playlist item** at `index` to its row and the page the row
 * opens. What isn't known is left out of the row's line. `currentLabel` is the
 * line of the row the playlist is on, `null` on every other.
 */
export function playlistItemRow(
  item: PlaylistItem,
  index: number,
  currentLabel: string | null
): { row: PlaylistItemRowItem; path: string } {
  const { tag, facts, path } = kindOf(item);
  return {
    row: {
      position: index + 1,
      title: item.title,
      sub: [...facts, toRuntimeLabel(item.runtimeMinutes)]
        .filter((fact) => fact !== null)
        .join(' · '),
      tag,
      currentLabel,
      backdropUrl: imageUrl(item.art.backdropPath),
      ...gradientFromId(item.art.titleId),
    },
    path,
  };
}
