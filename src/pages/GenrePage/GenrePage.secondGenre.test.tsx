import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import GenrePage from './GenrePage';
import { theme } from '@/styles/theme';
import type { GenreListPayload, GenrePayload } from '@/types';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';

/**
 * 80, Second genre, Phase 5 (issue #755): a stale `?second=`. A bookmark can
 * name a second no Horror title carries any more; the page applies it as
 * written, its Then pill shows it, and the grid says no movie is filed as the
 * chain rather than calling the whole Genre empty.
 */

/** Horror's Next genres today: Western is not among them. */
const NEXT: GenreListPayload = {
  total: 5,
  genres: [{ id: 'g2', name: 'Comedy', count: 3 }],
};

/** Horror read through the stale chain: the Genre whole, nothing kept. */
const HORROR_THEN_WESTERN: GenrePayload = {
  genre: 'Horror',
  total: 5,
  movies: [],
};

let fetchMock: ReturnType<
  typeof vi.fn<(input: RequestInfo | URL) => Promise<Response>>
>;

beforeEach(() => {
  fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>();
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockImplementation((input) => {
    const requested = String(input);
    if (requested.includes('/next')) {
      return Promise.resolve(okResponse(NEXT));
    }
    if (requested.startsWith('/api/genre/')) {
      return Promise.resolve(okResponse(HORROR_THEN_WESTERN));
    }
    return Promise.reject(new Error(`Unexpected request: ${requested}`));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderPage(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ThemeProvider theme={theme}>
        <Routes>
          <Route path="/genre/:name" element={<GenrePage />} />
        </Routes>
      </ThemeProvider>
    </MemoryRouter>
  );
}

/** The titles reads the page has asked for, as their query strings. */
function titleQueries(): URLSearchParams[] {
  return fetchMock.mock.calls
    .map(([input]) => String(input))
    .filter((requested) => !requested.includes('/next'))
    .map((requested) => new URLSearchParams(requested.split('?')[1] ?? ''));
}

describe('GenrePage: a stale ?second=', () => {
  it('opens with its pill showing it over the No movies are filed as state', async () => {
    renderPage('/genre/Horror?second=Western');

    expect(
      await screen.findByRole('button', { name: 'Horror with: Western' })
    ).toBeDefined();
    expect(
      await screen.findByText('No movies are filed as Horror with Western.')
    ).toBeDefined();
    expect(screen.getByText('No matches')).toBeDefined();
    expect(screen.queryByText('Nothing here')).toBeNull();
  });

  it('applies the pick as written to the Genre read', async () => {
    renderPage('/genre/Horror?second=Western');

    await waitFor(() => expect(titleQueries()).toHaveLength(1));
    expect(titleQueries()[0].get('second')).toBe('Western');
  });
});
