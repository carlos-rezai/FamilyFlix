import { useCallback, useEffect, useRef, useState } from 'react';

import { saveEpisodeWatched } from '@/api/saveEpisodeWatched/saveEpisodeWatched';
import { saveWatched } from '@/api/saveWatched/saveWatched';
import type { Playable } from '@/types';
import type { Neighbour } from '../usePlaylistQueue/usePlaylistQueue';

/** How close to the end of a title the **Up next card** appears. */
const UP_NEXT_SECONDS = 15;

/** What the rules read: the title playing, what follows, where its file is. */
export interface UpNextOptions {
  /** The movie or the episode playing. */
  playable: Playable;
  /**
   * The **Neighbour** after it: `null` when nothing follows, `undefined` while
   * that isn't known yet.
   */
  next: Neighbour | null | undefined;
  /** The **Absolute position**. */
  position: number;
  /** How long the file runs, from the **Playback read**. */
  duration: number;
  /** Whether the file has reached its end. */
  ended: boolean;
  /**
   * What the end of the file does when nothing follows; `null` for a movie
   * opened by itself, which stays at its end.
   */
  onLast: (() => void) | null;
  /** What the end of the file does after _Cancel_, the title staying put. */
  onCancelledEnd?: () => void;
}

/** What the screen draws from, and the card's two answers. */
export interface UpNext {
  /** What the card offers, or `null`: nothing, not known yet, or cancelled. */
  upNext: Neighbour | null;
  /** The whole seconds left in the file, rounded up. */
  secondsLeft: number;
  /** Whether the card is on screen. */
  showUpNext: boolean;
  /** _Play now_: this title marked watched, then the next one. */
  playNow: () => void;
  /** _Cancel_: no card and no auto-play, for this title only. */
  cancel: () => void;
}

/**
 * **Up next**: what the player does at a title's end, its rules in one place.
 * Moving on at any other moment is the skip pair's.
 *
 * - The card shows while there is a **Neighbour** after this title, the family
 *   has not cancelled it, and 15 seconds or less of the file remain, counted
 *   rounded up, so the last fraction of a second still reads 1.
 * - _Play now_ marks this title watched and moves on. The write is
 *   best-effort: the family has already moved on, and a refused one leaves
 *   nothing on this screen to put back.
 * - _Cancel_ holds for the title it was pressed on, and no other.
 * - At the end of the file, a next title not cancelled plays; with none,
 *   `onLast` decides; a cancelled one stays where it is, and `onCancelledEnd`
 *   is told.
 *
 * Only the moment the file ends decides; a change of mind after it does not.
 * A file that ends before what follows is known decides once it is, unless the
 * family seeks back first. So the effect is keyed on those two alone and reads
 * everything else through a ref to the latest values.
 */
export function useUpNext({
  playable,
  next,
  position,
  duration,
  ended,
  onLast,
  onCancelledEnd,
}: UpNextOptions): UpNext {
  const { kind, id } = playable;
  const titleKey = `${kind}:${id}`;

  // Cancelled *for this title*: held against its key, so the next one arrives
  // uncancelled whether or not the screen is remounted for it.
  const [cancelledFor, setCancelledFor] = useState<string | null>(null);
  const cancelled = cancelledFor === titleKey;

  const upNext = cancelled ? null : (next ?? null);
  const secondsLeft = Math.ceil(duration - position);
  const showUpNext =
    upNext !== null &&
    duration > 0 &&
    secondsLeft > 0 &&
    secondsLeft <= UP_NEXT_SECONDS;

  const playNow = useCallback(() => {
    if (upNext === null) {
      return;
    }
    const save = kind === 'episode' ? saveEpisodeWatched : saveWatched;
    save(id, true).catch(() => undefined);
    upNext.play();
  }, [kind, id, upNext]);

  const cancel = useCallback(() => setCancelledFor(titleKey), [titleKey]);

  const latest = useRef({ next, cancelled, onLast, onCancelledEnd });
  latest.current = { next, cancelled, onLast, onCancelledEnd };

  const known = next !== undefined;
  useEffect(() => {
    if (!ended || !known) {
      return;
    }
    const now = latest.current;
    if (!now.next) {
      now.onLast?.();
      return;
    }
    if (now.cancelled) {
      now.onCancelledEnd?.();
      return;
    }
    now.next.play();
  }, [ended, known]);

  return { upNext, secondsLeft, showUpNext, playNow, cancel };
}
