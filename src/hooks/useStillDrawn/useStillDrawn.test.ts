import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { EXIT_MS } from '../useExit/useExit';
import { useStillDrawn } from './useStillDrawn';

/** 93, Motion, the refactor (issue #909): open, or closed and not yet gone. */

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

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
    wait(EXIT_MS - 1);
    expect(result.current).toBe(true);

    wait(1);
    expect(result.current).toBe(false);
  });

  it('stays true when opened again on the way out', () => {
    const { result, rerender } = renderDrawn(true);
    rerender({ open: false });
    wait(EXIT_MS - 1);

    rerender({ open: true });
    wait(EXIT_MS);

    expect(result.current).toBe(true);
  });
});
