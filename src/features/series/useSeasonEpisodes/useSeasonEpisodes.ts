import { useCallback, useMemo } from 'react';

import type { SeasonPageModel } from '@/types';
import { useOptimisticEdit } from '@/hooks/useOptimisticEdit/useOptimisticEdit';
import { saveSeasonWatched } from '../api/api';
import {
  marked,
  patchEpisodes,
  restoreEpisodes,
} from '../markEpisodes/markEpisodes';
import { seasonView } from '../seasonView/seasonView';
import { useSeriesRead } from '../useSeriesRead/useSeriesRead';
import {
  useWatchedEdit,
  type UseWatchedEditResult,
} from '../useWatchedEdit/useWatchedEdit';

type SeasonState =
  | { status: 'loading'; season: null }
  | { status: 'error'; season: null }
  | { status: 'not-found'; season: null; seriesFound: boolean }
  | { status: 'ready'; season: SeasonPageModel };

export type UseSeasonEpisodesResult = SeasonState &
  UseWatchedEditResult & {
    /** Re-run the read after a failure. */
    retry: () => void;
    /** Mark the whole season: shown at once, put back if the save is refused. */
    toggleSeason: () => void;
  };

/**
 * The series named by the URL through `useSeriesRead` — the series page's own
 * load — and season `number` picked from it per render by `seasonView`, or
 * `not-found` for a series or season the library does not hold. One
 * episode's marks are `useWatchedEdit`'s; the season mark keeps the heart's
 * bargain through `useOptimisticEdit`.
 */
export function useSeasonEpisodes(
  seriesId: string,
  number: number
): UseSeasonEpisodesResult {
  const read = useSeriesRead(seriesId);
  const { retry, editSeries } = read;

  const detail = read.detail;
  const edit = useOptimisticEdit(detail, editSeries);
  const { toggleEpisode, menuItemsFor } = useWatchedEdit(detail, editSeries);
  const seasonEpisodes = useMemo(
    () =>
      detail?.seasons.find((season) => season.number === number)?.episodes ??
      [],
    [detail, number]
  );

  const toggleSeason = useCallback(() => {
    if (seasonEpisodes.length === 0) {
      return;
    }
    const ids = new Set(seasonEpisodes.map((episode) => episode.id));
    edit({
      next: !seasonEpisodes.every((episode) => episode.watched),
      capture: () => seasonEpisodes,
      apply: (held, value) =>
        patchEpisodes(held, (episode) =>
          ids.has(episode.id) ? marked(episode, value) : episode
        ),
      restore: restoreEpisodes,
      save: (id, value) => saveSeasonWatched(id, number, value),
    });
  }, [seasonEpisodes, number, edit]);

  const handlers = { retry, toggleEpisode, menuItemsFor, toggleSeason };

  if (read.status === 'loading') {
    return { status: 'loading', season: null, ...handlers };
  }
  if (read.status === 'error') {
    return { status: 'error', season: null, ...handlers };
  }
  if (read.status === 'not-found') {
    return {
      status: 'not-found',
      season: null,
      seriesFound: false,
      ...handlers,
    };
  }
  const season = seasonView(read.detail, number);
  if (season === null) {
    return {
      status: 'not-found',
      season: null,
      seriesFound: true,
      ...handlers,
    };
  }
  return { status: 'ready', season, ...handlers };
}
