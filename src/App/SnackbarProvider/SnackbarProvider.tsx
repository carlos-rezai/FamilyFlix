import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Snackbar } from '@/components';
import { motion } from '@/tokens';
import { prefersReducedMotion } from '@/utils';
import {
  SnackbarContext,
  type SnackbarApi,
  type SnackbarNotice,
} from '@/App/useSnackbar/useSnackbar';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { Slot, Stack } from './SnackbarProvider.styles';

/** How long a notice stays before the stack takes it off on its own. */
const NOTICE_LIFETIME_MS = 5_000;

/** How long an **Exit** is drawn: the exit animations' own time. */
const HOLD = parseFloat(motion.durFast);

/** A notice in the queue, under the id `notify` answered for it. */
interface QueuedNotice {
  id: number;
  notice: SnackbarNotice;
  /** Taken off already, and drawn only for its **Exit**. */
  leaving: boolean;
}

export interface SnackbarProviderProps {
  children: ReactNode;
}

/**
 * The **Snackbar stack** and its queue, mounted once in `App` above the route
 * table, so a notice raised on one route is still there on the next. No portal:
 * `fixed` here has nothing to escape.
 *
 * The queue is an array appended to, so DOM order is oldest-first and the
 * stack's `column-reverse` puts the newest nearest the corner. Ids come off a
 * counter, monotonically increasing; at most one `setTimeout` per notice is
 * held in a ref keyed by id. `notify` pushes and answers the id; `dismiss(id)`
 * takes the notice off, harmless when there is none to take. Both update
 * through functional `setState` and close over no state, so the memoised
 * context value never changes identity. Nothing caps, dedupes or coalesces;
 * every outstanding timer is cleared on unmount.
 *
 * However a notice is taken off, it leaves the same way: its entry is marked
 * `leaving` where it stands, and dropped once its **Exit** has been drawn. By
 * then it is only a picture: inert, so a press lands on the page under it, its
 * focus let go, its action spent and a second dismissal ignored. Under
 * **Reduced motion** it is dropped at once.
 *
 * The one exception to the timer rule is the **Actionable snackbar**: a notice
 * whose `action` is present arms no timer and persists until it is actioned or
 * dismissed. The action's presence is the whole of the timing — the notice
 * carries no `duration` and no `dismissible`. Pressing the action is the one
 * thing the stack does on a caller's behalf: it takes the notice off first,
 * then runs `onClick`, so no caller has to remember the step. The ✕ takes an
 * actionable notice off without running `onClick`, and `dismiss(id)` retracts
 * one nobody pressed.
 *
 * The stack is always mounted, empty or not, and carries no live region and no
 * role of its own: the roles are on the cards alone.
 */
export function SnackbarProvider({ children }: SnackbarProviderProps) {
  const [queue, setQueue] = useState<QueuedNotice[]>([]);
  const nextId = useRef(1);
  /** The notices still up, not leaving: known before the next render is. */
  const standing = useRef(new Set<number>());
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const unmounted = useRef(false);
  const stackRef = useRef<HTMLDivElement>(null);

  /** Takes a notice off, and answers whether it was still there to take. */
  const takeOff = useCallback((id: number): boolean => {
    if (!standing.current.delete(id)) {
      return false;
    }
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);

    const drop = () => {
      timers.current.delete(id);
      setQueue((current) => current.filter((queued) => queued.id !== id));
    };
    // A screen that goes with the stack takes its notice back after the
    // stack's own cleanup, when no timer may be armed any more.
    if (unmounted.current || prefersReducedMotion()) {
      drop();
      return true;
    }

    setQueue((current) =>
      current.map((queued) =>
        queued.id === id ? { ...queued, leaving: true } : queued
      )
    );
    timers.current.set(id, setTimeout(drop, HOLD));
    return true;
  }, []);

  const dismiss = useCallback((id: number) => void takeOff(id), [takeOff]);

  const notify = useCallback(
    (notice: SnackbarNotice) => {
      const id = nextId.current;
      nextId.current += 1;
      standing.current.add(id);
      setQueue((current) => [...current, { id, notice, leaving: false }]);
      if (notice.action === undefined) {
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), NOTICE_LIFETIME_MS)
        );
      }
      return id;
    },
    [dismiss]
  );

  useEffect(() => {
    const outstanding = timers.current;
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      outstanding.forEach((timer) => clearTimeout(timer));
      outstanding.clear();
    };
  }, []);

  // A leaving card is still drawn, so the focus one of its buttons had would
  // stay in it: it falls to the page instead, as when the card was removed.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      stackRef.current?.contains(active) &&
      active.closest('[inert]') !== null
    ) {
      active.blur();
    }
  }, [queue]);

  const api = useMemo<SnackbarApi>(
    () => ({ notify, dismiss }),
    [notify, dismiss]
  );

  /*
   * The context rather than the throwing `useDisplayPreference()`: the stack
   * is drawn the same with no preference as with a `null` one, so a provider
   * absent above it — every suite that mounts the stack alone — reads as off.
   */
  const framed =
    useContext(DisplayPreferenceContext)?.ultrawideMargins === true;

  return (
    <SnackbarContext.Provider value={api}>
      {children}
      <Stack ref={stackRef} $framed={framed}>
        {queue.map(
          ({ id, leaving, notice: { variant, title, message, action } }) => (
            <Slot
              key={id}
              inert={leaving || undefined}
              aria-hidden={leaving ? 'true' : undefined}
            >
              <Snackbar
                variant={variant}
                title={title}
                message={message}
                actionLabel={action?.label}
                onAction={
                  action &&
                  (() => {
                    if (takeOff(id)) {
                      action.onClick();
                    }
                  })
                }
                onDismiss={() => dismiss(id)}
                leaving={leaving}
              />
            </Slot>
          )
        )}
      </Stack>
    </SnackbarContext.Provider>
  );
}
