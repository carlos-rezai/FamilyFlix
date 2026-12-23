import { useCallback, useMemo } from 'react';

import type { EpisodeContinueEntry } from '@/types';
import { saveSeriesContinueRemoved } from '../../api/api';
import {
  useContinueRemoval,
  type ContinueRemoval,
} from '../../useContinueRemoval/useContinueRemoval';
import { episodeContinueView } from '../episodeContinueView/episodeContinueView';

/**
 * The series' **Continue Watching row**, for both series bodies: the entries a
 * body last read (`undefined` before a read lands) drawn as their **Episode
 * continue cards**, and a show **Removed from Continue** through its own route.
 * A card carries its episode's id and stands for its series, so a removal is
 * saved under the series'. The removal, its notice and its reload are
 * {@link useContinueRemoval}'s.
 */
export function useSeriesContinueRow(
  entries: EpisodeContinueEntry[] | undefined,
  reload: () => void
): ContinueRemoval {
  const cards = useMemo(
    () => entries?.map(episodeContinueView) ?? [],
    [entries]
  );
  const seriesIdOf = useCallback(
    (cardId: string) =>
      entries?.find(({ episode }) => episode.id === cardId)?.series.id ??
      cardId,
    [entries]
  );

  return useContinueRemoval({
    cards,
    titleIdOf: seriesIdOf,
    save: saveSeriesContinueRemoved,
    reload,
  });
}
