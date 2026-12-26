import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { tickClock } from '@/test-support/tickClock/tickClock';

import { EXIT_MS } from '../useExit/useExit';
import { useStillDrawn } from './useStillDrawn';

/** 93, Motion, the refactor (issue #909): open, or closed and not yet gone. */

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const renderDrawn = (initial: boolean) =>
  renderHook(({ open }) => useStillDrawn(open), {
    initialProps: { open: initial },
  });

describe('useStillDrawn', () => {
  it('is false for what was never open', () => {
    expect(renderDrawn(false).result.current).toBe(false);
  });

  it('is true while open, and until the Exit is over', () => {
    const { result, rerender } = renderDrawn(true);
    expect(result.current).toBe(true);

    rerender({ open: false });
    tickClock(EXIT_MS - 1);
    expect(result.current).toBe(true);

    tickClock(1);
    expect(result.current).toBe(false);
  });

  it('stays true when opened again on the way out', () => {
    const { result, rerender } = renderDrawn(true);
    rerender({ open: false });
    tickClock(EXIT_MS - 1);

    rerender({ open: true });
    tickClock(EXIT_MS);

    expect(result.current).toBe(true);
  });
});
