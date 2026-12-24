import type { EpisodeRef, PlaylistItem, QueueEntry } from '@/types';

/**
 * An episode as the queue plays it: which it is, and its own place and length.
 */
export interface QueueEpisode extends EpisodeRef {
  resumePositionSeconds: number;
  runtimeMinutes: number | null;
}

/** One **Playlist item** with what it plays. */
export interface QueueTitle {
  item: PlaylistItem;
  /** A movie's own place; `0` for a series or a season. */
  resumePositionSeconds: number;
  /** In series order, Season 0 first; none for a movie. */
  episodes: QueueEpisode[];
}

/** The regular seasons, then the specials. */
const specialsLast = (episodes: QueueEpisode[]): QueueEpisode[] => [
  ...episodes.filter(({ season }) => season !== 0),
  ...episodes.filter(({ season }) => season === 0),
];

function entriesOf({
  item,
  resumePositionSeconds,
  episodes,
}: QueueTitle): QueueEntry[] {
  const { key: itemKey, ref, title, runtimeMinutes, art } = item;
  if (ref.kind === 'movie') {
    return [
      {
        itemKey,
        playable: { kind: 'movie', id: ref.movieId },
        title,
        episode: null,
        resumePositionSeconds,
        runtimeMinutes,
        art,
      },
    ];
  }
  return specialsLast(episodes).map(
    ({ resumePositionSeconds, runtimeMinutes, ...episode }) => ({
      itemKey,
      playable: { kind: 'episode', id: episode.id },
      title,
      episode,
      resumePositionSeconds,
      runtimeMinutes,
      art,
    })
  );
}

/**
 * The **Playlist queue**: what a playlist plays, film by film and episode by
 * episode. A movie is one entry, a season its episodes in order, a series its
 * regular seasons and then its specials; a title with no episodes gives none.
 */
export function playlistQueue(titles: QueueTitle[]): QueueEntry[] {
  return titles.flatMap(entriesOf);
}
