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
  /** _Previous episode_: always `null` for now, no read carries one yet. */
  previousEpisode: (() => void) | null;
  /** _Next episode_: play the episode after this one. */
  nextEpisode: (() => void) | null;
}

/**
 * **Episode skip**: a **Sideways move** to a **Neighbour episode**, at any
 * moment of this one.
 *
 * It writes nothing: the episode left keeps its position, and only _Play now_
 * marks one watched. It reads nothing of **Up next** either, so a _Cancel_ on
 * the card doesn't reach it.
 */
export function useEpisodeSkip({
  episode,
  navigate,
}: EpisodeSkipOptions): EpisodeSkip {
  const nextId = episode?.next?.id ?? null;

  return useMemo(
    () => ({
      previousEpisode: null,
      nextEpisode:
        nextId === null
          ? null
          : () => navigate(episodePlayPath(nextId), { replace: true }),
    }),
    [nextId, navigate]
  );
}
