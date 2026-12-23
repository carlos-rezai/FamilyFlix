import type { Episode, SeasonSummary } from '@/types';

/** The specials' season, which **Up to here** never mixes with the others. */
const SPECIALS = 0;

/**
 * The episodes **Up to here** from one, itself included, in watching order and
 * whatever their **Status**: across the regular seasons from a regular episode,
 * Season 0's alone from a special. None for an episode the seasons don't hold.
 */
export function episodesUpTo(
  seasons: readonly SeasonSummary[],
  episodeId: string
): Episode[] {
  const own = seasons.find((season) =>
    season.episodes.some((episode) => episode.id === episodeId)
  );
  if (own === undefined) {
    return [];
  }
  const fromSpecial = own.number === SPECIALS;
  const reachable = seasons
    .filter((season) => (season.number === SPECIALS) === fromSpecial)
    .flatMap((season) => season.episodes);
  const last = reachable.findIndex((episode) => episode.id === episodeId);
  return reachable.slice(0, last + 1);
}
