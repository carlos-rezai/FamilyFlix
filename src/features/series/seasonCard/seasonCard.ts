import type { SeasonCardSeason, SeasonSummary } from '@/types';
import { gradientFromId, imageUrl } from '@/utils';

/**
 * Maps one season to its **Season card**: the one model the **Series page**'s
 * grid and the **Season page**'s _Other seasons_ both draw. The watched count
 * is whole episodes: a part-watched one is not a watched one.
 */
export function seasonCard(
  season: SeasonSummary,
  seriesId: string
): SeasonCardSeason {
  const { g1, g2 } = gradientFromId(seriesId);

  return {
    number: season.number,
    episodeCount: season.episodes.length,
    watchedCount: season.episodes.filter((episode) => episode.watched).length,
    g1,
    g2,
    posterUrl: imageUrl(season.posterPath),
  };
}
