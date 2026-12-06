import { describe, it, expect } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';

import { useHalfStarBands } from './useHalfStarBands';
import {
  DisplayPreferenceContext,
  type DisplayPreferenceApi,
} from '@/App/useDisplayPreference/useDisplayPreference';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';

/**
 * 83, Rating bands, Phase 3 (issue #780).
 *
 * `useHalfStarBands()` answers the household's **Half-star bands** as the
 * Rating pill reads it: `null` until the settings read lands (so the pill can
 * wait for it, as the Genre pill waits for its **Row view**), the stored
 * value after.
 */

function withPreference(halfStarBands: boolean | null) {
  const value = makeDisplayPreferenceApi({
    halfStarBands,
  } as Partial<DisplayPreferenceApi>);
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <DisplayPreferenceContext.Provider value={value}>
        {children}
      </DisplayPreferenceContext.Provider>
    );
  };
}

describe('useHalfStarBands', () => {
  it('is null until the read lands', () => {
    const { result } = renderHook(() => useHalfStarBands(), {
      wrapper: withPreference(null),
    });

    expect(result.current).toBeNull();
  });

  it.each([true, false])('answers the landed value, %s', (on) => {
    const { result } = renderHook(() => useHalfStarBands(), {
      wrapper: withPreference(on),
    });

    expect(result.current).toBe(on);
  });
});
