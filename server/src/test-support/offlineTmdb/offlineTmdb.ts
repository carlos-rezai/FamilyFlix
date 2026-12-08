import type { TmdbClient } from '../../enrichment/tmdbClient/tmdbClient';
import { TMDB_OWN_ORIGIN } from '../../enrichment/tmdbOrigin/tmdbOrigin';

/**
 * A TMDB client that never goes online: every question answers
 * **unreachable**. For the suites that compose the router for something else
 * and must still hand it an `enrichment/` domain.
 */
export function offlineTmdb(): TmdbClient {
  const unreachable = { kind: 'unreachable' } as const;
  return {
    origin: TMDB_OWN_ORIGIN,
    authenticate: () => Promise.resolve('unreachable'),
    searchMovie: () => Promise.resolve(unreachable),
    movie: () => Promise.resolve(unreachable),
    searchTv: () => Promise.resolve(unreachable),
    tv: () => Promise.resolve(unreachable),
    season: () => Promise.resolve(unreachable),
    seasonImages: () => Promise.resolve(unreachable),
    seriesImages: () => Promise.resolve(unreachable),
    image: () => Promise.resolve(unreachable),
    reachable: () => Promise.resolve(false),
  };
}
