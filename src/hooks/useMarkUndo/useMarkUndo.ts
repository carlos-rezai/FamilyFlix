import { useCallback, useEffect, useRef } from 'react';

import { useUndoNotice } from '../useUndoNotice/useUndoNotice';

/** One mark's own offer, made once it is stored. */
export type OfferUndo = (message: string, onUndo: () => void) => void;

/**
 * Only the latest edit of what is on screen can be undone: a **Watch mark** or
 * a movie's check on a title, and an edit of a **Playlist** or of the Playlists
 * tab. All of them are marks here. Every press starts a mark, which takes the
 * standing **Undo notice** off and answers that mark's own offer; an offer
 * raises nothing once a newer mark has started, since the earlier states it
 * would put back no longer describe the screen. A mark with nothing to undo
 * starts one all the same, and never offers.
 *
 * A mark is over when its title or playlist leaves the screen: `titleId`, what
 * names it, changing, even where the page stays up for the next title, or the
 * page unmounting.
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
