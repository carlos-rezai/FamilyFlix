import type { ReactNode } from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { useTitleTab } from './useTitleTab';

/** 89, Playlists, Phase 2 (issue #837): the **Title tab** off the URL. */
describe('useTitleTab', () => {
  it.each([
    ['/', 'movies'],
    ['/?tab=movies', 'movies'],
    ['/?tab=series', 'series'],
    ['/?tab=playlists', 'movies'],
  ])('reads %s as %s', (entry, tab) => {
    const { result } = renderHook(() => useTitleTab(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[entry]}>{children}</MemoryRouter>
      ),
    });

    expect(result.current).toBe(tab);
  });
});
