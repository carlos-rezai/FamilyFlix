import type { Episode } from '@/types';
import { nextEpisodeOf } from '@/utils';
import type { HeldSeries } from '../useSeriesRead/useSeriesRead';

/**
 * The held read with each episode `patch` answers for replaced, and each
 * season's Next episode and the series' derived again over the result.
 */
export function patchEpisodes(
  detail: HeldSeries,
  patch: (episode: Episode) => Episode
): HeldSeries {
  const seasons = detail.seasons.map((season) => {
    const episodes = season.episodes.map(patch);
    return { ...season, episodes, next: nextEpisodeOf(episodes) };
  });
  return {
    ...detail,
    seasons,
    next: nextEpisodeOf(seasons.flatMap((season) => season.episodes)),
  };
}

/** The held read with every episode as `snapshot` holds it, else as it was. */
export function restoreEpisodes(
  held: HeldSeries,
  snapshot: readonly Episode[]
): HeldSeries {
  const byId = new Map(snapshot.map((episode) => [episode.id, episode]));
  return patchEpisodes(held, (episode) => byId.get(episode.id) ?? episode);
}
