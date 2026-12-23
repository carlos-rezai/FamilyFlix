import type { SeasonPageModel } from '@/types';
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
  };

/**
 * The series named by the URL through `useSeriesRead` — the series page's own
 * load — and season `number` picked from it per render by `seasonView`, or
 * `not-found` for a series or season the library does not hold. The
 * marks, one episode's and the season's, are `useWatchedEdit`'s.
 */
export function useSeasonEpisodes(
  seriesId: string,
  number: number
): UseSeasonEpisodesResult {
  const read = useSeriesRead(seriesId);
  const { retry, editSeries } = read;
  const watchedEdit = useWatchedEdit(read.detail, editSeries);
  const handlers = { retry, ...watchedEdit };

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
