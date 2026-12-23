import { useCallback } from 'react';

import type { Episode, EpisodeMenuItem, WatchMark } from '@/types';
import { saveEpisodeWatched } from '@/api/saveEpisodeWatched/saveEpisodeWatched';
import {
  useOptimisticEdit,
  type EditRecord,
} from '@/hooks/useOptimisticEdit/useOptimisticEdit';
import { saveWatchMark } from '../api/api';
import {
  markedAs,
  patchEpisodes,
  restoreEpisodes,
} from '../markEpisodes/markEpisodes';
import type { HeldSeries } from '../useSeriesRead/useSeriesRead';

export interface UseWatchedEditResult {
  /** The **Watched button**: flip one episode's mark. */
  toggleEpisode: (episodeId: string) => void;
  /** What one episode's **Episode menu** offers, in order. */
  menuItemsFor: (episodeId: string) => EpisodeMenuItem[];
}

/** The **Watch mark** a watched flag stands for. */
const flagMark = (watched: boolean): WatchMark =>
  watched ? 'watched' : 'unwatched';

/**
 * The marks made on one episode, over the held series read: each shown at once
 * and, if the save is refused, that episode put back in silence. The **Episode
 * menu**'s go through the series' marks route, the **Watched button**'s through
 * the episode's own.
 */
export function useWatchedEdit(
  detail: HeldSeries | null,
  editSeries: EditRecord<HeldSeries>
): UseWatchedEditResult {
  const edit = useOptimisticEdit(detail, editSeries);

  const episodeOf = useCallback(
    (episodeId: string) =>
      detail?.seasons
        .flatMap((season) => season.episodes)
        .find((episode) => episode.id === episodeId),
    [detail]
  );

  const mark = useCallback(
    (
      episode: Episode,
      as: WatchMark,
      save: (seriesId: string) => Promise<WatchMark>
    ) =>
      edit<WatchMark, Episode[]>({
        next: as,
        capture: () => [episode],
        apply: (held, value) =>
          patchEpisodes(held, (candidate) =>
            candidate.id === episode.id ? markedAs(candidate, value) : candidate
          ),
        restore: restoreEpisodes,
        save,
      }),
    [edit]
  );

  const toggleEpisode = useCallback(
    (episodeId: string) => {
      const episode = episodeOf(episodeId);
      if (episode === undefined) {
        return;
      }
      const next = !episode.watched;
      mark(episode, flagMark(next), () =>
        saveEpisodeWatched(episodeId, next).then(flagMark)
      );
    },
    [episodeOf, mark]
  );

  const menuItemsFor = useCallback(
    (episodeId: string): EpisodeMenuItem[] => {
      const episode = episodeOf(episodeId);
      if (episode === undefined) {
        return [];
      }
      const item = (label: string, as: WatchMark): EpisodeMenuItem => ({
        label,
        onSelect: () =>
          mark(episode, as, (seriesId) =>
            saveWatchMark(seriesId, [episodeId], as).then(() => as)
          ),
      });
      return [
        episode.watched
          ? item('Mark as unwatched', 'unwatched')
          : item('Mark as watched', 'watched'),
        ...(episode.status === 'in-progress'
          ? [item('Start over (clear progress)', 'reset')]
          : []),
      ];
    },
    [episodeOf, mark]
  );

  return { toggleEpisode, menuItemsFor };
}
