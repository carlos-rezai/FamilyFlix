import type { QueueEntry } from '@/types';

/** A movie's entry in a **Playlist queue**, of an item of its own. */
export function movieEntry(
  id: string,
  title: string,
  overrides: Partial<QueueEntry> = {}
): QueueEntry {
  return {
    itemKey: `movie:${id}`,
    playable: { kind: 'movie', id },
    title,
    episode: null,
    resumePositionSeconds: 0,
    runtimeMinutes: null,
    art: { titleId: id, posterPath: null, backdropPath: null },
    ...overrides,
  };
}

/**
 * An episode of _Harbor & Vine_ in a **Playlist queue**, of the item `itemKey`
 * names, its id `makeEpisode`'s: `s<season>e<number>`.
 */
export function episodeEntry(
  itemKey: string,
  season: number,
  number: number,
  overrides: Partial<QueueEntry> = {}
): QueueEntry {
  const id = `s${season}e${number}`;
  return {
    itemKey,
    playable: { kind: 'episode', id },
    title: 'Harbor & Vine',
    episode: { id, season, number, title: null, stillPath: null },
    resumePositionSeconds: 0,
    runtimeMinutes: null,
    art: { titleId: 'harbor', posterPath: null, backdropPath: null },
    ...overrides,
  };
}
