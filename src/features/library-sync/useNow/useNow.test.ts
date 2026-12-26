import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useNow } from './useNow';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-09-13T10:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useNow', () => {
  it('moves on each second, and stops with its caller', () => {
    const { result, unmount } = renderHook(() => useNow());

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.toISOString()).toBe('2026-09-13T10:00:03.000Z');

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
