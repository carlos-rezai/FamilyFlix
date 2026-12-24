import { useCallback, useEffect, useMemo, useRef } from 'react';

import { useSnackbar } from '@/App/useSnackbar/useSnackbar';

/** How long a notice that offers an action stays up. */
const LIFETIME_MS = 7_000;

export interface ActionNotice {
  /** Raise a notice offering the action; `onAction` runs only on its press. */
  raise: (message: string, onAction: () => void) => void;
  /** Take every notice this hook raised off at once, running nothing. */
  retract: () => void;
}

/**
 * A notice offering one action under `label`, from its rise to whichever of its
 * ends comes first: the press, 7 seconds, `retract`, or the owner unmounting.
 * The hook takes it off itself, because the **Snackbar stack** never times a
 * notice that carries an action. Once its owner has unmounted it raises
 * nothing.
 */
export function useActionNotice(label: string): ActionNotice {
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
    (message: string, onAction: () => void) => {
      if (!mounted.current) {
        return;
      }
      const noticeId = notify({
        variant: 'info',
        message,
        action: {
          label,
          // The stack has taken the notice off by now; only its timer is left.
          onClick: () => {
            clearTimeout(notices.current.get(noticeId));
            notices.current.delete(noticeId);
            onAction();
          },
        },
      });
      notices.current.set(
        noticeId,
        setTimeout(() => {
          notices.current.delete(noticeId);
          dismiss(noticeId);
        }, LIFETIME_MS)
      );
    },
    [label, notify, dismiss]
  );

  return useMemo(() => ({ raise, retract }), [raise, retract]);
}
