import type { EpisodeRef, QueueEntry } from '@/types';
import { formatEpisodeTag } from '@/utils';

/** What plays before or after the title playing, and what the card draws. */
export interface Neighbour {
  /** _S01E04_, or _Movie_. */
  code: string;
  title: string | null;
  /**
   * A movie's backdrop or an episode's **Still**; `null` draws the gradient.
   */
  artPath: string | null;
  /** The id its gradient is derived from: its own. */
  gradientId: string;
  /** The **Sideways move** onto it. */
  play: () => void;
}

/** What the **Up next card** draws of a **Neighbour**. */
export type DrawnNeighbour = Omit<Neighbour, 'play'>;

/** An episode of the show playing, by its own title. */
export function drawnFromEpisode(episode: EpisodeRef): DrawnNeighbour {
  return {
    code: formatEpisodeTag(episode),
    title: episode.title,
    artPath: episode.stillPath,
    gradientId: episode.id,
  };
}

/** An entry of the **Playlist queue**, an episode under its series' title. */
export function drawnFromEntry({
  playable,
  title,
  episode,
  art,
}: QueueEntry): DrawnNeighbour {
  if (episode === null) {
    return {
      code: 'Movie',
      title,
      artPath: art.backdropPath,
      gradientId: playable.id,
    };
  }
  return {
    ...drawnFromEpisode(episode),
    title: episode.title ? `${title} · ${episode.title}` : title,
  };
}
