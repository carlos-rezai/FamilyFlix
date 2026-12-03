import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';

import { useNextGenres } from './useNextGenres';
import type { GenreListPayload } from '@/types';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';

// 80, Second genre, Phase 2 (issue #752): the **Next genres** a **Then pill**
// is drawn from, read once per chain and never per search. A failure is an
// empty list, and the hook says whether the read has landed.

const NEXT: GenreListPayload = {
  total: 3,
  genres: [
    { id: 'g2', name: 'Comedy', count: 2 },
    { id: 'g3', name: 'Drama', count: 1 },
  ],
};

let fetchMock: ReturnType<
  typeof vi.fn<(input: RequestInfo | URL) => Promise<Response>>
>;

beforeEach(() => {
  fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Every next-genres request the hook has issued, as its URL. */
function nextRequests(): string[] {
  return fetchMock.mock.calls
    .map(([input]) => String(input))
    .filter((url) => url.includes('/next'));
}

/** Lets a test move the URL on, the way a header control does. */
let goTo: (url: string) => void;

function Navigator() {
  const navigate = useNavigate();
  goTo = (url: string) => navigate(url, { replace: true });
  return null;
}

function routerAt(url: string) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter initialEntries={[url]}>
        {children}
        <Navigator />
      </MemoryRouter>
    );
  };
}

function mount(genre: string, url = `/genre/${genre}`) {
  return renderHook(({ name }: { name: string }) => useNextGenres([name]), {
    initialProps: { name: genre },
    wrapper: routerAt(url),
  });
}

describe('useNextGenres', () => {
  it('has not landed before its read answers, then holds the Next genres', async () => {
    let answer: (response: Response) => void = () => undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        })
    );

    const { result } = mount('Horror');

    expect(result.current.landed).toBe(false);
    expect(result.current.list).toEqual({ total: 0, genres: [] });

    await act(async () => {
      answer(okResponse(NEXT));
    });

    await waitFor(() => expect(result.current.landed).toBe(true));
    expect(result.current.list).toEqual(NEXT);
    expect(nextRequests()).toEqual(['/api/genre/Horror/next']);
  });

  it('reads once per chain, never as the search or the sort change', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(okResponse(NEXT)));

    const { result, rerender } = mount('Horror');
    await waitFor(() => expect(result.current.landed).toBe(true));

    act(() => goTo('/genre/Horror?q=night'));
    act(() => goTo('/genre/Horror?q=night&sort=a-z'));
    await waitFor(() => expect(result.current.landed).toBe(true));

    expect(nextRequests()).toHaveLength(1);

    rerender({ name: 'Comedy' });

    await waitFor(() => expect(nextRequests()).toHaveLength(2));
    expect(nextRequests()[1]).toBe('/api/genre/Comedy/next');
  });

  it('lands on an empty list when the read fails', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    const { result } = mount('Horror');

    await waitFor(() => expect(result.current.landed).toBe(true));
    expect(result.current.list).toEqual({ total: 0, genres: [] });
  });
});
