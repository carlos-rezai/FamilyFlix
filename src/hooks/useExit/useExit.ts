import { useEffect, useReducer, useRef } from 'react';

import { motion } from '@/tokens';
import { prefersReducedMotion } from '@/utils';

/** How long an **Exit** is drawn: the exit animations' own time. */
export const EXIT_MS = parseFloat(motion.durFast);

export interface Exit<T> {
  /** What to draw: the value, or the last one while it leaves. */
  shown: T | null;
  /** The value is gone, and what is drawn is only its picture. */
  leaving: boolean;
}

/**
 * The **Exit** of whatever comes and goes: a value in, or `null`; out, what to
 * draw and whether it is leaving. The last value is held for `durFast` after
 * it goes, then dropped; a new one is taken at once, and ends the Exit. Under
 * **Reduced motion** nothing is held.
 *
 * The value may be a new object on every render, so it is held in a ref: only
 * the end of an Exit asks for a render of its own.
 */
export function useExit<T>(value: T | null): Exit<T> {
  const last = useRef<T | null>(null);
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const present = value !== null;

  useEffect(() => {
    if (value !== null) {
      last.current = value;
    }
  });

  useEffect(() => {
    if (present || last.current === null) {
      return;
    }
    if (prefersReducedMotion()) {
      last.current = null;
      return;
    }

    const timer = setTimeout(() => {
      last.current = null;
      redraw();
    }, EXIT_MS);

    return () => clearTimeout(timer);
  }, [present]);

  if (value !== null) {
    return { shown: value, leaving: false };
  }
  if (last.current === null || prefersReducedMotion()) {
    return { shown: null, leaving: false };
  }
  return { shown: last.current, leaving: true };
}
