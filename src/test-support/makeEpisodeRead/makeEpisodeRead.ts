import type { Episode, EpisodeRead, EpisodeRef } from '@/types';

/**
 * A **Neighbour episode** for a test, untitled and with no **Still**, its id
 * `makeEpisode`'s: `s<season>e<number>`.
 */
export function makeEpisodeRef(
  season: number,
  number: number,
  overrides: Partial<EpisodeRef> = {}
): EpisodeRef {
  return {
    id: `s${season}e${number}`,
    season,
    number,
    title: null,
    stillPath: null,
    ...overrides,
  };
}

/**
 * The player's read of `episode` for a test, in _Harbor & Vine_ and with no
 * **Neighbour episodes** unless given. It takes a whole `Episode`, so a suite
 * with a specimen of its own keeps it.
 */
export function makeEpisodeRead(
  episode: Episode,
  neighbours: Partial<Pick<EpisodeRead, 'previous' | 'next'>> = {}
): EpisodeRead {
  return {
    episode,
    series: { id: 'harbor', title: 'Harbor & Vine' },
    previous: null,
    next: null,
    ...neighbours,
  };
}
