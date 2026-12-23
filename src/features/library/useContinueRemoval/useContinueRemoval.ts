import { useMemo, useState } from 'react';

import type { ContinueCardMovie } from '@/types';

export interface ContinueRemovalOptions {
  /** The Continue Watching row's cards, as the body last read them. */
  cards: ContinueCardMovie[];
  /**
   * The title a card stands for: a series' card carries an episode's id. Keep
   * its identity across renders, or the cards are filtered on every one.
   */
  titleIdOf: (cardId: string) => string;
  /** The route: answers with the value it stored, rejects when refused. */
  save: (titleId: string, removed: boolean) => Promise<boolean>;
  /** Read the body again, behind the **Skeleton latch**. */
  reload: () => void;
}

export interface ContinueRemoval {
  /** The cards still in the row, in the order read. */
  cards: ContinueCardMovie[];
  /** Take the title a card stands for out of the row. */
  remove: (cardId: string) => void;
}

/**
 * **Removed from Continue**, from the press to the read after it: the card
 * leaves at once, the save goes out, and once it is stored the body reads
 * again, so the next title in the queue comes in. A refused save puts the card
 * back in its place and reads nothing.
 *
 * The titles removed in this sitting are held and filtered out of every read,
 * because a read can be from before a later save and would flash its card back.
 */
export function useContinueRemoval({
  cards,
  titleIdOf,
  save,
  reload,
}: ContinueRemovalOptions): ContinueRemoval {
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());

  const remove = (cardId: string) => {
    const titleId = titleIdOf(cardId);
    const putBack = () =>
      setRemoved((held) => new Set([...held].filter((id) => id !== titleId)));

    setRemoved((held) => new Set(held).add(titleId));
    save(titleId, true).then(
      (stored) => (stored ? reload() : putBack()),
      putBack
    );
  };

  const shown = useMemo(
    () => cards.filter((card) => !removed.has(titleIdOf(card.id))),
    [cards, removed, titleIdOf]
  );

  return { cards: shown, remove };
}
