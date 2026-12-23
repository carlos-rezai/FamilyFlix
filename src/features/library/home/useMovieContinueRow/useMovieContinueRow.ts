import { useMemo } from 'react';

import type { Movie } from '@/types';
import { saveContinueRemoved } from '../../api/api';
import {
  useContinueRemoval,
  type ContinueRemoval,
} from '../../useContinueRemoval/useContinueRemoval';
import { continueView } from '../continueView/continueView';

/** A film's Continue card carries the film's own id. */
const ownId = (cardId: string) => cardId;

/**
 * The films' **Continue Watching row**, for both movie bodies: the films a body
 * last read (`undefined` before a read lands) drawn as their cards, and one
 * **Removed from Continue** through the film's own route. The removal, its
 * notice and its reload are {@link useContinueRemoval}'s.
 */
export function useMovieContinueRow(
  films: Movie[] | undefined,
  reload: () => void
): ContinueRemoval {
  const cards = useMemo(() => films?.map(continueView) ?? [], [films]);

  return useContinueRemoval({
    cards,
    titleIdOf: ownId,
    save: saveContinueRemoved,
    reload,
  });
}
