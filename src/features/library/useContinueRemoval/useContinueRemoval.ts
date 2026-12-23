import { useEffect, useMemo, useRef, useState } from 'react';

import { useSnackbar } from '@/App/useSnackbar/useSnackbar';
import type { ContinueCardMovie } from '@/types';

/** How long a removal's notice, and so its _Undo_, stays up. */
const UNDO_LIFETIME_MS = 7_000;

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
 *
 * A stored removal raises a notice offering _Undo_, which the hook takes off
 * itself: the **Snackbar stack** never times one that carries an action. Undo
 * saves `false` and reads again, so the server decides the place; refused, it
 * leaves the title out, because that is what the library holds. The notices go
 * with the body, and a save it leaves behind lands in silence.
 */
export function useContinueRemoval({
  cards,
  titleIdOf,
  save,
  reload,
}: ContinueRemovalOptions): ContinueRemoval {
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const { notify, dismiss } = useSnackbar();
  const mounted = useRef(false);
  // Every notice of ours that may still be up, and the timer that ends it.
  const notices = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const raised = notices.current;
    mounted.current = true;
    return () => {
      mounted.current = false;
      raised.forEach((timer, noticeId) => {
        clearTimeout(timer);
        dismiss(noticeId);
      });
      raised.clear();
    };
  }, [dismiss]);

  const putBack = (titleId: string) =>
    setRemoved((held) => new Set([...held].filter((id) => id !== titleId)));

  const undo = (titleId: string) => {
    save(titleId, false).then(
      (stored) => {
        if (stored || !mounted.current) {
          return;
        }
        putBack(titleId);
        reload();
      },
      () => undefined
    );
  };

  const raiseNotice = (titleId: string, title: string) => {
    const noticeId = notify({
      variant: 'info',
      message: `Removed “${title}” from Continue Watching.`,
      action: {
        label: 'Undo',
        // The stack has taken the notice off by now; only its timer is left.
        onClick: () => {
          clearTimeout(notices.current.get(noticeId));
          notices.current.delete(noticeId);
          undo(titleId);
        },
      },
    });
    notices.current.set(
      noticeId,
      setTimeout(() => {
        notices.current.delete(noticeId);
        dismiss(noticeId);
      }, UNDO_LIFETIME_MS)
    );
  };

  const remove = (cardId: string) => {
    const card = cards.find(({ id }) => id === cardId);
    if (card === undefined) {
      return;
    }
    const titleId = titleIdOf(cardId);

    setRemoved((held) => new Set(held).add(titleId));
    save(titleId, true).then(
      (stored) => {
        if (!mounted.current) {
          return;
        }
        if (!stored) {
          putBack(titleId);
          return;
        }
        raiseNotice(titleId, card.title);
        reload();
      },
      () => putBack(titleId)
    );
  };

  const shown = useMemo(
    () => cards.filter((card) => !removed.has(titleIdOf(card.id))),
    [cards, removed, titleIdOf]
  );

  return { cards: shown, remove };
}
