import { act } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * Moves a faked clock on by `ms` under `act`, at once: a state set by a timer
 * due inside `ms` has rendered by the time it returns. `advanceClock`'s
 * synchronous sibling, for a suite with no promise to wait for.
 *
 * The caller fakes the clock (`vi.useFakeTimers()`) and restores it.
 */
export function tickClock(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}
