import { useMemo } from 'react';

import type { EpisodeRead, EpisodeRef, Playable } from '@/types';
import {
  moveToEpisode,
  type SidewaysNavigate,
} from '../moveToEpisode/moveToEpisode';
import { drawnFromEpisode, type Neighbour } from '../neighbour/neighbour';

/** What the rules read: the title playing, and the way to another. */
export interface EpisodeSkipOptions {
  /** A movie has no **Neighbours** of its own, and no read to wait for. */
  kind: Playable['kind'];
  /** The episode's read, or absent for a film and until the read lands. */
  episode: EpisodeRead | undefined;
  /** The router's navigate. */
  navigate: SidewaysNavigate;
}

/** The two **Neighbours** in the show, `null` where there is nowhere to go. */
export interface EpisodeSkip {
  /** The episode before this one; `null` until the read lands too. */
  previous: Neighbour | null;
  /** The episode after this one; `undefined` until the read lands. */
  next: Neighbour | null | undefined;
}

/**
 * **Episode skip** in a show: the **Neighbour episodes** of the one playing,
 * each played by a **Sideways move**, at any moment of this one.
 *
 * It writes nothing: what becomes of the episode left is the **Watch
 * reporter**'s on the way out, its position kept or, past the **Finish
 * threshold**, watched. It reads nothing of **Up next** either, so a _Cancel_
 * on the card doesn't reach it.
 */
export function useEpisodeSkip({
  kind,
  episode,
  navigate,
}: EpisodeSkipOptions): EpisodeSkip {
  return useMemo(() => {
    if (kind === 'movie') {
      return { previous: null, next: null };
    }
    if (episode === undefined) {
      return { previous: null, next: undefined };
    }
    const neighbour = (ref: EpisodeRef | null): Neighbour | null =>
      ref === null
        ? null
        : {
            ...drawnFromEpisode(ref),
            play: () => moveToEpisode(navigate, ref.id),
          };
    return {
      previous: neighbour(episode.previous),
      next: neighbour(episode.next),
    };
  }, [kind, episode, navigate]);
}
