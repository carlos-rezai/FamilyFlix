import { useCallback, useEffect, useMemo, useRef } from 'react';

import { useSnackbar } from '@/App/useSnackbar/useSnackbar';

/** How long an **Undo notice** stays up. */
const UNDO_LIFETIME_MS = 7_000;

export interface UndoNotice {
  /** Raise a notice offering _Undo_; `onUndo` runs only when it is pressed. */
  raise: (message: string, onUndo: () => void) => void;
  /** Take every notice this hook raised off at once, undoing nothing. */
  retract: () => void;
}

/**
 * The **Undo notice**, from its rise to whichever of its ends comes first:
 * _Undo_, 7 seconds, `retract`, or the owner unmounting. The hook takes it off
 * itself, because the **Snackbar stack** never times a notice that carries an
 * action. Once its owner has unmounted it raises nothing.
 */
export function useUndoNotice(): UndoNotice {
  const { notify, dismiss } = useSnackbar();
  const mounted = useRef(false);
  // Every notice of ours that may still be up, and the timer that ends it.
  const notices = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const retract = useCallback(() => {
    notices.current.forEach((timer, noticeId) => {
      clearTimeout(timer);
      dismiss(noticeId);
    });
    notices.current.clear();
  }, [dismiss]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      retract();
    };
  }, [retract]);

  const raise = useCallback(
    (message: string, onUndo: () => void) => {
      if (!mounted.current) {
        return;
      }
      const noticeId = notify({
        variant: 'info',
        message,
        action: {
          label: 'Undo',
          // The stack has taken the notice off by now; only its timer is left.
          onClick: () => {
            clearTimeout(notices.current.get(noticeId));
            notices.current.delete(noticeId);
            onUndo();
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
    },
    [notify, dismiss]
  );

  return useMemo(() => ({ raise, retract }), [raise, retract]);
}
