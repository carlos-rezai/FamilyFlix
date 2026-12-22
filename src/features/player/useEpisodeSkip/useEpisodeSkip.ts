import { useMemo } from 'react';

import type { EpisodeRead } from '@/types';
import { episodePlayPath } from '@/utils';

/** What the rules read: the episode playing, and the way to another. */
export interface EpisodeSkipOptions {
  /** The episode's read, or absent for a film and until the read lands. */
  episode: EpisodeRead | undefined;
  /** The router's navigate: moving on is a `replace`. */
  navigate: (to: string, options: { replace: true }) => void;
}

/** Each side's handler, or `null` where there is nowhere to go. */
export interface EpisodeSkip {
  /** _Previous episode_: play the episode before this one. */
  previousEpisode: (() => void) | null;
  /** _Next episode_: play the episode after this one. */
  nextEpisode: (() => void) | null;
}

/**
 * **Episode skip**: a **Sideways move** to a **Neighbour episode**, at any
 * moment of this one.
 *
 * It writes nothing: what becomes of the episode left is the **Watch
 * reporter**'s on the way out, its position kept or, past the **Finish
 * threshold**, watched. It reads nothing of **Up next** either, so a _Cancel_
 * on the card doesn't reach it.
 */
export function useEpisodeSkip({
  episode,
  navigate,
}: EpisodeSkipOptions): EpisodeSkip {
  const previousId = episode?.previous?.id ?? null;
  const nextId = episode?.next?.id ?? null;

  return useMemo(() => {
    const moveTo = (id: string | null) =>
      id === null
        ? null
        : () => navigate(episodePlayPath(id), { replace: true });
    return { previousEpisode: moveTo(previousId), nextEpisode: moveTo(nextId) };
  }, [previousId, nextId, navigate]);
}
