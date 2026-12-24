import type { EpisodeRef } from '@/types';
import { formatEpisodeTag } from '@/utils';

/** What the line reads of an **Episode**. */
type TitledEpisode = Pick<EpisodeRef, 'season' | 'number' | 'title'>;

/**
 * The **Title line**: `Heat` for a film, and for an episode
 * `Harbor & Vine · S02E04 · The Auction`, ending at the tag when it has no
 * title. `name` is the film's title or the show's; `null` leaves the show out,
 * as a **Player list** row does in a show.
 */
export function titleLine(
  name: string | null,
  episode: TitledEpisode | null
): string {
  const parts =
    episode === null
      ? [name]
      : [name, formatEpisodeTag(episode), episode.title];
  return parts.filter((part) => part !== null && part !== '').join(' · ');
}
