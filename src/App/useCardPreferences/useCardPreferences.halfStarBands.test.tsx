import { describe, it, expect } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';

import { useCardPreferences } from './useCardPreferences';
import {
  DisplayPreferenceContext,
  type DisplayPreferenceApi,
} from '@/App/useDisplayPreference/useDisplayPreference';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';

/**
 * 83, Rating bands, Phase 3 (issue #780).
 *
 * The **Card preferences** carry `halfStarBands`, `true` only once the read
 * has landed on, so every card prints the **Score label** until the read
 * lands, and with the switch off.
 */

function withHalfStarBands(halfStarBands: boolean | null) {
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

/** `halfStarBands` as the hook answers it. */
const halfStarBandsOf = (preferences: ReturnType<typeof useCardPreferences>) =>
  (
    preferences as ReturnType<typeof useCardPreferences> & {
      halfStarBands?: unknown;
    }
  ).halfStarBands;

describe('useCardPreferences: halfStarBands', () => {
  it('is true once the read has landed on', () => {
    const { result } = renderHook(() => useCardPreferences(), {
      wrapper: withHalfStarBands(true),
    });

    expect(halfStarBandsOf(result.current)).toBe(true);
  });

  it('is false while the read is pending, once it has landed off, and with no provider', () => {
    for (const landed of [null, false]) {
      const { result } = renderHook(() => useCardPreferences(), {
        wrapper: withHalfStarBands(landed),
      });

      expect(halfStarBandsOf(result.current)).toBe(false);
    }

    expect(
      halfStarBandsOf(renderHook(() => useCardPreferences()).result.current)
    ).toBe(false);
  });
});
