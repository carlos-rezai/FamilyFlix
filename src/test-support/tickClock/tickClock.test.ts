import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useEffect, useState } from 'react';

import { tickClock } from './tickClock';

/**
 * 93, Motion, the refactor (issue #909). The claims the exit suites lean on: a
 * timer due inside the step has fired and its state has rendered by the time
 * the call returns; one due after has not.
 */

/** `true` once `ms` have passed. */
function useLater(ms: number): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setDone(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return done;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('tickClock', () => {
  it('has rendered what a timer due inside the step set, and nothing after', () => {
    const { result } = renderHook(() => ({
      soon: useLater(100),
      later: useLater(200),
    }));

    tickClock(100);

    expect(result.current).toEqual({ soon: true, later: false });
  });

  it('carries on from where the last step left the clock', () => {
    const { result } = renderHook(() => useLater(200));

    tickClock(199);
    expect(result.current).toBe(false);

    tickClock(1);
    expect(result.current).toBe(true);
  });
});
