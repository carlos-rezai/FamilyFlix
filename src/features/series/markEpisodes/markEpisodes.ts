import type { Episode, EpisodeWatchState, WatchMark } from '@/types';
import type { HeldSeries } from '../useSeriesRead/useSeriesRead';

/**
 * One episode as a page shows it after a mark — the movie's rule: watched
 * forgets the resume position, unwatched keeps it.
 */
export function marked(episode: Episode, watched: boolean): Episode {
  if (watched) {
    return {
      ...episode,
      watched: true,
      resumePositionSeconds: 0,
      status: 'watched',
    };
  }
  return {
    ...episode,
    watched: false,
    status: episode.resumePositionSeconds > 0 ? 'in-progress' : 'unwatched',
  };
}

/** {@link marked} by a **Watch mark**: `reset` forgets the position as well. */
export function markedAs(episode: Episode, as: WatchMark): Episode {
  return as === 'reset'
    ? marked({ ...episode, resumePositionSeconds: 0 }, false)
    : marked(episode, as === 'watched');
}

/** One episode with its **Watch state** set to `state`, its Status following. */
export function withWatchState(
  episode: Episode,
  state: EpisodeWatchState
): Episode {
  const { watched, resumePositionSeconds, lastWatchedAt } = state;
  return {
    ...marked({ ...episode, resumePositionSeconds }, watched),
    resumePositionSeconds,
    lastWatchedAt,
  };
}

/**
 * The **Next episode** over a list in season, then episode order — the
 * server's `nextEpisodeOf` mirrored, so a mark redraws _Resume_ / _Play_ at
 * once rather than naming an episode it has just marked watched: the first
 * part-watched of any season, else the first unwatched outside Season 0, else
 * the first outside it. A list of only specials keeps the plain rule.
 */
export function nextOf(episodes: readonly Episode[]): Episode | null {
  const regular = episodes.filter((episode) => episode.season !== 0);
  const candidates = regular.length > 0 ? regular : episodes;
  return (
    episodes.find((episode) => episode.status === 'in-progress') ??
    candidates.find((episode) => episode.status === 'unwatched') ??
    candidates[0] ??
    null
  );
}

/**
 * The held read with each episode `patch` answers for replaced, and each
 * season's Next episode and the series' derived again over the result.
 */
export function patchEpisodes(
  detail: HeldSeries,
  patch: (episode: Episode) => Episode
): HeldSeries {
  const seasons = detail.seasons.map((season) => {
    const episodes = season.episodes.map(patch);
    return { ...season, episodes, next: nextOf(episodes) };
  });
  return {
    ...detail,
    seasons,
    next: nextOf(seasons.flatMap((season) => season.episodes)),
  };
}

/** The held read with every episode as `snapshot` holds it, else as it was. */
export function restoreEpisodes(
  held: HeldSeries,
  snapshot: readonly Episode[]
): HeldSeries {
  const byId = new Map(snapshot.map((episode) => [episode.id, episode]));
  return patchEpisodes(held, (episode) => byId.get(episode.id) ?? episode);
}
