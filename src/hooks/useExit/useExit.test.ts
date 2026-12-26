import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';

import { useExit } from './useExit';
import { motion } from '@/tokens';
import { tickClock } from '@/test-support/tickClock/tickClock';

/**
 * 93, Motion, Phase 6 (issue #904): what is closed is still drawn for its
 * **Exit**. A value in, or `null`; out, what to draw and whether it is leaving.
 * The last value is held for `durFast` after it goes, and under **Reduced
 * motion** not at all.
 */

/** The hold, read from the token as the hook reads it. */
const HOLD = parseFloat(motion.durFast);

const NOTHING = { shown: null, leaving: false };

function renderExit(initial: string | null) {
  return renderHook(({ value }) => useExit(value), {
    initialProps: { value: initial },
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useExit: with nothing leaving', () => {
  it('draws nothing for a null that was never anything else', () => {
    const { result } = renderExit(null);

    expect(result.current).toEqual(NOTHING);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('draws the value while there is one, however long that is', () => {
    const { result } = renderExit('Heat');
    expect(result.current).toEqual({ shown: 'Heat', leaving: false });

    tickClock(HOLD * 10);
    expect(result.current).toEqual({ shown: 'Heat', leaving: false });
  });

  it('draws a changed value at once', () => {
    const { result, rerender } = renderExit('Heat');

    rerender({ value: 'Coco' });

    expect(result.current).toEqual({ shown: 'Coco', leaving: false });
  });
});

describe('useExit: leaving', () => {
  it('holds the last value for durFast, marked leaving, then drops it', () => {
    const { result, rerender } = renderExit('Heat');
    rerender({ value: 'Coco' });

    rerender({ value: null });
    expect(result.current).toEqual({ shown: 'Coco', leaving: true });

    tickClock(HOLD - 1);
    expect(result.current).toEqual({ shown: 'Coco', leaving: true });

    tickClock(1);
    expect(result.current).toEqual(NOTHING);
  });

  it('is not held longer by a render on the way', () => {
    const { result, rerender } = renderExit('Heat');
    rerender({ value: null });
    tickClock(HOLD - 1);

    rerender({ value: null });
    tickClock(1);

    expect(result.current).toEqual(NOTHING);
  });

  it('holds an empty string, which is a value', () => {
    const { result, rerender } = renderExit('');

    rerender({ value: null });

    expect(result.current).toEqual({ shown: '', leaving: true });
  });

  it.each(['Coco', 'Heat'])(
    'takes %s at once while Heat leaves, and keeps it',
    (next) => {
      const { result, rerender } = renderExit('Heat');
      rerender({ value: null });
      tickClock(HOLD - 1);

      rerender({ value: next });
      expect(result.current).toEqual({ shown: next, leaving: false });

      // The first Exit's end is not this value's.
      tickClock(HOLD);
      expect(result.current).toEqual({ shown: next, leaving: false });
    }
  );

  it('gives a second Exit its whole time', () => {
    const { result, rerender } = renderExit('Heat');
    rerender({ value: null });
    tickClock(HOLD - 1);
    rerender({ value: 'Coco' });

    rerender({ value: null });
    tickClock(HOLD - 1);
    expect(result.current).toEqual({ shown: 'Coco', leaving: true });

    tickClock(1);
    expect(result.current).toEqual(NOTHING);
  });

  it('leaves no timer behind when unmounted', () => {
    const { rerender, unmount } = renderExit('Heat');
    rerender({ value: null });
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('useExit: under reduced motion', () => {
  it('holds nothing', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }))
    );
    const { result, rerender } = renderExit('Heat');
    expect(result.current).toEqual({ shown: 'Heat', leaving: false });

    rerender({ value: null });

    expect(result.current).toEqual(NOTHING);
  });
});
