import type { ReactNode } from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { useLibraryQuery } from './useLibraryQuery';
import { LocationProbe, url } from '@/test-support/LocationProbe/LocationProbe';

// Rating bands (issue #779): `setRatingBand` writes the **Rating band** to
// `?rating=` as `from-below`, the top band as `from`, and clears it for none.

function mountOn(entries: string[] = ['/']) {
  return renderHook(() => useLibraryQuery(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
        {children}
        <LocationProbe />
      </MemoryRouter>
    ),
  });
}

describe('useLibraryQuery: the Rating band', () => {
  it('reads the band the URL is carrying', () => {
    const { result } = mountOn(['/?rating=6-8']);

    expect(result.current.query.ratingBand).toEqual({ from: 6, below: 8 });
  });

  it('writes a band into the URL as from-below', () => {
    const { result } = mountOn(['/']);

    act(() => result.current.setRatingBand({ from: 6, below: 8 }));

    expect(url()).toBe('/?rating=6-8');
  });

  it('writes the top band as 10', () => {
    const { result } = mountOn(['/']);

    act(() => result.current.setRatingBand({ from: 10 }));

    expect(url()).toBe('/?rating=10');
  });

  it('clears ?rating= for no band, leaving the search and order alone', () => {
    const { result } = mountOn(['/?q=lighthouse&sort=a-z&rating=6-8']);

    act(() => result.current.setRatingBand(undefined));

    const written = new URLSearchParams(String(url()).split('?')[1]);
    expect(written.has('rating')).toBe(false);
    expect(written.get('q')).toBe('lighthouse');
    expect(written.get('sort')).toBe('a-z');
  });
});
