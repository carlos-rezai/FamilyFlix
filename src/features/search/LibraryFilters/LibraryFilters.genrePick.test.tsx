import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { LibraryFilters } from './LibraryFilters';
import { DisplayPreferenceProvider } from '@/App/DisplayPreferenceProvider/DisplayPreferenceProvider';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import type { Settings } from '@/types';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import {
  LocationProbe,
  navigationType,
  pathname,
  search,
  url,
} from '@/test-support/LocationProbe/LocationProbe';

/**
 * Genre pick (issue #758): a genre chosen in the Genre pill opens that
 * genre's **Genre page**, as its row's **View all** does, under either **Row
 * view** and on either tab. Only the **Carried sort** travels; the home's URL
 * is left as it was, so Back returns to it. The **View rows** are unchanged.
 * Mounted under the real `DisplayPreferenceProvider` over a stubbed `fetch`.
 */

const SETTINGS_ROUTE = '/api/settings';
const MOVIE_ROW_VIEW_ROUTE = '/api/settings/movie-row-view';
const SERIES_ROW_VIEW_ROUTE = '/api/settings/series-row-view';

const GENRE_LIST = {
  total: 30,
  genres: [
    { id: 'g1', name: 'Action', count: 9 },
    { id: 'g2', name: 'Horror', count: 7 },
    { id: 'g3', name: 'Drama', count: 12 },
    { id: 'g4', name: 'Science Fiction', count: 4 },
  ],
};

const SERIES_GENRE_LIST = {
  total: 5,
  genres: [
    { id: 'g3', name: 'Drama', count: 3 },
    { id: 'g5', name: 'Family', count: 2 },
  ],
};

let stored: Settings;

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

beforeEach(() => {
  stored = makeSettings({ movieRowView: 'genre', seriesRowView: 'all' });
  fetchMock =
    vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
  fetchMock.mockImplementation((input, init) => {
    const requested = String(input);
    if (requested === SETTINGS_ROUTE) {
      return Promise.resolve(okResponse(stored));
    }
    if (requested.startsWith(`${SETTINGS_ROUTE}/`)) {
      const body = JSON.parse(String(init?.body)) as { value: unknown };
      return Promise.resolve(okResponse({ value: body.value }));
    }
    if (requested.includes('/api/series/genres')) {
      return Promise.resolve(okResponse(SERIES_GENRE_LIST));
    }
    if (requested.includes('/api/genres')) {
      return Promise.resolve(okResponse(GENRE_LIST));
    }
    return Promise.reject(new Error(`Unexpected request: ${requested}`));
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderFilters(entry = '/') {
  const view = render(
    <MemoryRouter initialEntries={[entry]}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <DisplayPreferenceProvider>
            <LibraryFilters />
          </DisplayPreferenceProvider>
        </SnackbarProvider>
      </ThemeProvider>
      <LocationProbe withBack />
    </MemoryRouter>
  );
  await act(async () => undefined);
  return view;
}

/** The Genre pill, once the settings read has landed. */
const genrePill = (value: string) =>
  screen.findByRole('button', { name: `Genre: ${value}` });

/** Open the pill showing `value`, wait for the genre list, and pick `row`. */
async function choose(pillValue: string, row: string) {
  const control = await genrePill(pillValue);
  act(() => control.focus());
  fireEvent.click(control);
  await waitFor(() =>
    expect(
      within(control.parentElement as HTMLElement).queryAllByRole('menuitem')
        .length
    ).toBeGreaterThan(2)
  );
  fireEvent.click(screen.getByRole('menuitem', { name: row }));
}

/** The values written to one setting, in order. */
function writesTo(route: string): unknown[] {
  return fetchMock.mock.calls
    .filter(([input]) => String(input) === route)
    .map(
      ([, init]) => (JSON.parse(String(init?.body)) as { value: unknown }).value
    );
}

/** The current query's parameters, read as a set rather than a spelling. */
const params = () => new URLSearchParams(search() ?? '');

describe('LibraryFilters: a Genre pick opens the Genre page', () => {
  it('opens /genre/Horror on Movies, browsed By genre', async () => {
    await renderFilters('/');

    await choose('All Genres', 'Horror');

    expect(url()).toBe('/genre/Horror');
  });

  it('opens /genre/Horror on Movies, browsed All', async () => {
    stored = makeSettings({ movieRowView: 'all', seriesRowView: 'all' });
    await renderFilters('/');

    await choose('All movies', 'Horror');

    expect(url()).toBe('/genre/Horror');
  });

  it('opens /genre/Drama?tab=series on the Series tab', async () => {
    await renderFilters('/?tab=series');

    await choose('All series', 'Drama');

    expect(url()).toBe('/genre/Drama?tab=series');
  });

  it('opens the Genre page from a home a leftover ?genre= still narrows', async () => {
    await renderFilters('/?genre=Drama');

    await choose('Drama', 'Action');

    expect(url()).toBe('/genre/Action');
  });

  it('encodes a name with a space', async () => {
    await renderFilters('/');

    await choose('All Genres', 'Science Fiction');

    expect(pathname()).toBe('/genre/Science%20Fiction');
  });
});

describe('LibraryFilters: what a Genre pick carries', () => {
  it('carries a non-default sort, and neither the search nor the rating', async () => {
    await renderFilters('/?q=north&rating=6&sort=a-z');

    await choose('All Genres', 'Horror');

    expect(url()).toBe('/genre/Horror?sort=a-z');
  });

  it('carries nothing at the default sort, so the route is clean', async () => {
    await renderFilters('/?q=north&rating=6');

    await choose('All Genres', 'Horror');

    expect(url()).toBe('/genre/Horror');
  });

  it('carries the sort beside the tab on the Series tab', async () => {
    await renderFilters('/?tab=series&q=harbor&rating=6&sort=year');

    await choose('All series', 'Drama');

    expect(pathname()).toBe('/genre/Drama');
    expect(Object.fromEntries(params())).toEqual({
      sort: 'year',
      tab: 'series',
    });
  });
});

describe('LibraryFilters: a Genre pick leaves the home as it was', () => {
  it('writes no ?genre=, and pushes, so Back returns to the home untouched', async () => {
    const home = '/?tab=series&q=harbor&rating=6&sort=year';
    await renderFilters(home);

    await choose('All series', 'Drama');

    expect(pathname()).toBe('/genre/Drama');
    expect(params().has('genre')).toBe(false);
    expect(navigationType()).toBe('PUSH');

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(url()).toBe(home);
    expect(await genrePill('All series')).toBeDefined();
    expect(writesTo(SERIES_ROW_VIEW_ROUTE)).toEqual([]);
    expect(writesTo(MOVIE_ROW_VIEW_ROUTE)).toEqual([]);
  });

  it('draws no snackbar on a pick', async () => {
    await renderFilters('/');

    await choose('All Genres', 'Horror');

    expect(url()).toBe('/genre/Horror');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('LibraryFilters: the View rows still navigate nowhere', () => {
  it('switches the Row view and takes ?genre= off, staying on the home', async () => {
    await renderFilters('/?q=north&genre=Drama');

    await choose('Drama', 'All movies');

    expect(await genrePill('All movies')).toBeDefined();
    await waitFor(() =>
      expect(writesTo(MOVIE_ROW_VIEW_ROUTE)).toEqual(['all'])
    );
    expect(pathname()).toBe('/');
    expect(params().has('genre')).toBe(false);
    expect(params().get('q')).toBe('north');
  });
});
