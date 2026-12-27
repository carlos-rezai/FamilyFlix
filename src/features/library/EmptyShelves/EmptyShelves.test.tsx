import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, useNavigate } from 'react-router-dom';

import { LibraryBody } from '../LibraryBody/LibraryBody';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { theme } from '@/styles/theme';
import type { RowView } from '@/types';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makeSeriesDetail } from '@/test-support/makeSeriesDetail/makeSeriesDetail';

/**
 * 94, Library sync, Phase 11 (issue #923): a search that finds nothing,
 * cleared. What it found is still held while the whole library is on its way,
 * and that is no empty library: the count is never asked for.
 */

const FILM = makeMovie({ id: 'm1', title: 'Northwind' });
const { series: SHOW } = makeSeriesDetail();

const CONTINUE = { continuePlaylists: [], continueWatching: [] };
const ROWS = { rows: [], favorites: [], other: null, ...CONTINUE };

let asked: string[];
/** Lets the unfiltered read answer. */
let answer: () => void;

beforeEach(() => {
  asked = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function Clear({ to }: { to: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(to)}>
      Clear
    </button>
  );
}

describe('EmptyShelves: a fruitless search, cleared', () => {
  it.each<[string, RowView, string, object, object, string]>([
    [
      'movies',
      'genre',
      '/api/home',
      ROWS,
      { ...ROWS, rows: [{ genre: 'Drama', count: 1, movies: [FILM] }] },
      FILM.title,
    ],
    [
      'movies',
      'all',
      '/api/movies',
      { movies: [], ...CONTINUE },
      { movies: [FILM], ...CONTINUE },
      FILM.title,
    ],
    [
      'series',
      'genre',
      '/api/series/rows',
      ROWS,
      { ...ROWS, rows: [{ genre: 'Drama', count: 1, series: [SHOW] }] },
      SHOW.title,
    ],
    [
      'series',
      'all',
      '/api/series',
      { series: [], episodeCount: 0, ...CONTINUE },
      { series: [SHOW], episodeCount: 1, ...CONTINUE },
      SHOW.title,
    ],
  ])(
    'asks for no count in %s under %s',
    async (tab, rowView, endpoint, none, filled, title) => {
      const held = new Promise<void>((resolve) => {
        answer = resolve;
      });
      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL) => {
          asked.push(String(input));
          if (String(input) !== endpoint) return okResponse(none);
          await held;
          return okResponse(filled);
        })
      );
      render(
        <ThemeProvider theme={theme}>
          <DisplayPreferenceContext.Provider
            value={makeDisplayPreferenceApi({
              movieRowView: rowView,
              seriesRowView: rowView,
            })}
          >
            <MemoryRouter initialEntries={[`/?tab=${tab}&q=zzz`]}>
              <SnackbarProvider>
                <Clear to={`/?tab=${tab}`} />
                <LibraryBody />
              </SnackbarProvider>
            </MemoryRouter>
          </DisplayPreferenceContext.Provider>
        </ThemeProvider>
      );
      await screen.findByText('Nothing here');

      await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
      await waitFor(() => expect(asked).toContain(endpoint));
      expect(
        screen.queryByText(/Your library is empty|0 series · 0 episodes/)
      ).toBeNull();

      await act(async () => answer());
      expect(await screen.findByRole('button', { name: title })).toBeDefined();
      expect(asked).not.toContain('/api/titles/count');
    }
  );
});
