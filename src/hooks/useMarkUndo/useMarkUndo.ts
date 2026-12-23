import { useCallback, useEffect, useRef } from 'react';

import { useUndoNotice } from '../useUndoNotice/useUndoNotice';

/** One mark's own offer, made once it is stored. */
export type OfferUndo = (message: string, onUndo: () => void) => void;

/**
 * Only the latest mark on a title can be undone. Every press starts a mark,
 * which takes the standing **Undo notice** off and answers that mark's own
 * offer; an offer raises nothing once a newer mark has started, since the
 * earlier states it would put back no longer describe the screen. A mark with
 * nothing to undo starts one all the same, and never offers.
 *
 * A mark is over when its title leaves the screen: `titleId` changing, even
 * where the page stays up for the next title, or the page unmounting.
 */
export function useMarkUndo(titleId: string | null): () => OfferUndo {
  const { raise, retract } = useUndoNotice();
  const latestMark = useRef(0);

  useEffect(
    () => () => {
      latestMark.current += 1;
      retract();
    },
    [titleId, retract]
  );

  return useCallback(() => {
    retract();
    latestMark.current += 1;
    const mark = latestMark.current;
    return (message, onUndo) => {
      if (mark === latestMark.current) {
        raise(message, onUndo);
      }
    };
  }, [raise, retract]);
}
