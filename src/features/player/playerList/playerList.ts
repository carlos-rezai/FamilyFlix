import type { SeasonSummary } from '@/types';

import { titleLine } from '../titleLine/titleLine';

/** One title in the **Player list**. */
export interface PlayerListRow {
  /** Its own among every row of the list. */
  key: string;
  /** What the **Title line** will say once it plays. */
  label: string;
  /** Whether it is the title playing: true of exactly one row. */
  playing: boolean;
  /** The **Sideways move** onto it. */
  play: () => void;
}

/** A run of rows, under a heading or, with `null`, none. */
export interface PlayerListSection {
  heading: string | null;
  rows: PlayerListRow[];
}

/**
 * A show's **Seasons** as the **Player list**'s sections, in the order _Next
 * episode_ walks them: the order the server answers, **Season** 0 first.
 */
export function sectionsFromSeasons(
  seasons: SeasonSummary[],
  playingId: string,
  play: (episodeId: string) => void
): PlayerListSection[] {
  return seasons.map(({ number, episodes }) => ({
    heading: `Season ${number}`,
    rows: episodes.map((episode) => ({
      key: episode.id,
      label: titleLine(null, episode),
      playing: episode.id === playingId,
      play: () => play(episode.id),
    })),
  }));
}
