import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import App from './App';
import type {
  GenrePayload,
  HomePayload,
  Movie,
  MovieGridPayload,
  Series,
  SeriesGenrePayload,
  SeriesHomePayload,
  SeriesRowsPayload,
  Settings,
} from '@/types';
import {
  LocationProbe,
  pathname,
  search,
  url,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makeSeries } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';

/**
 * Genre pick (issue #758), walked through `App`: from the **Browse home**, a
 * genre picked in the Genre pill opens its **Genre page**, which reads
 * `GET /api/genre/:name` (on the Series tab `GET /api/series/genre/:name`),
 * and the Genre page's Back lands on the home as it was left.
 *
 * The wire is stubbed to answer the home's bodies, the two genre lists and
 * both Genre page reads; it narrows nothing, since the walk is about where
 * the household lands, not what a read returns.
 */

const MOVIES: { item: Movie; genre: string }[] = [
  { item: makeMovie({ id: 'm1', title: 'Northwind' }), genre: 'Action' },
  { item: makeMovie({ id: 'm2', title: 'The Cellar' }), genre: 'Horror' },
  { item: makeMovie({ id: 'm3', title: 'Hollow Pines' }), genre: 'Horror' },
  {
    item: makeMovie({ id: 'm4', title: 'Orbital Drift' }),
    genre: 'Science Fiction',
  },
];

const SERIES: { item: Series; genre: string }[] = [
  { item: makeSeries({ id: 's1', title: 'Harbor & Vine' }), genre: 'Drama' },
  {
    item: makeSeries({ id: 's2', title: 'Lighthouse Keepers' }),
    genre: 'Drama',
  },
  { item: makeSeries({ id: 's3', title: 'Puddle Jumpers' }), genre: 'Family' },
];

/** A shelf's genres with their counts, most first, as a genre list. */
function genreList<T>(shelf: { item: T; genre: string }[]) {
  const names = [...new Set(shelf.map(({ genre }) => genre))];
  return {
    total: shelf.length,
    genres: names
      .map((name, index) => ({
        id: `g${index}`,
        name,
        count: shelf.filter(({ genre }) => genre === name).length,
      }))
      .sort((a, b) => b.count - a.count),
  };
}

/** A shelf's genre rows, in first-seen order. */
function rowsOf<T>(shelf: { item: T; genre: string }[]) {
  return [...new Set(shelf.map(({ genre }) => genre))].map((genre) => {
    const items = shelf.filter((entry) => entry.genre === genre);
    return { genre, count: items.length, items: items.map((e) => e.item) };
  });
}

let stored: Settings;

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

function answer(requested: string, init?: RequestInit): Promise<Response> {
  const [path] = requested.split('?');
  const method = (init?.method ?? 'GET').toUpperCase();

  if (method === 'POST') {
    return Promise.reject(new Error(`Unexpected write: ${requested}`));
  }
  if (path === '/api/settings') {
    return Promise.resolve(okResponse(stored));
  }
  if (path === '/api/genres') {
    return Promise.resolve(okResponse(genreList(MOVIES)));
  }
  if (path === '/api/series/genres') {
    return Promise.resolve(okResponse(genreList(SERIES)));
  }
  if (path === '/api/home') {
    const payload: HomePayload = {
      continuePlaylists: [],
      continueWatching: [],
      favorites: [],
      rows: rowsOf(MOVIES).map(({ genre, count, items }) => ({
        genre,
        count,
        movies: items,
      })),
      other: null,
    };
    return Promise.resolve(okResponse(payload));
  }
  if (path === '/api/movies') {
    const payload: MovieGridPayload = {
      movies: MOVIES.map((e) => e.item),
      continuePlaylists: [],
      continueWatching: [],
    };
    return Promise.resolve(okResponse(payload));
  }
  if (path === '/api/series') {
    const payload: SeriesHomePayload = {
      series: SERIES.map((e) => e.item),
      episodeCount: SERIES.length * 10,
      continuePlaylists: [],
      continueWatching: [],
    };
    return Promise.resolve(okResponse(payload));
  }
  if (path === '/api/series/rows') {
    const payload: SeriesRowsPayload = {
      rows: rowsOf(SERIES).map(({ genre, count, items }) => ({
        genre,
        count,
        series: items,
      })),
      other: null,
      favorites: [],
      continuePlaylists: [],
      continueWatching: [],
    };
    return Promise.resolve(okResponse(payload));
  }
  if (path.endsWith('/next')) {
    // The Then pill's read: nothing to offer.
    return Promise.resolve(okResponse({ total: 0, genres: [] }));
  }
  if (path.startsWith('/api/series/genre/')) {
    const genre = decodeURIComponent(path.slice('/api/series/genre/'.length));
    const series = SERIES.filter((e) => e.genre === genre).map((e) => e.item);
    const payload: SeriesGenrePayload = {
      genre,
      total: series.length,
      series,
    };
    return Promise.resolve(okResponse(payload));
  }
  if (path.startsWith('/api/genre/')) {
    const genre = decodeURIComponent(path.slice('/api/genre/'.length));
    const movies = MOVIES.filter((e) => e.genre === genre).map((e) => e.item);
    const payload: GenrePayload = { genre, total: movies.length, movies };
    return Promise.resolve(okResponse(payload));
  }
  return Promise.reject(new Error(`Unexpected request: ${requested}`));
}

beforeEach(() => {
  stored = makeSettings({ movieRowView: 'genre', seriesRowView: 'all' });
  fetchMock =
    vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
  fetchMock.mockImplementation((input, init) => answer(String(input), init));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderApp(entry = '/') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
      <LocationProbe />
    </MemoryRouter>
  );
}

/** Every GET so far, as its path and query. */
const reads = () =>
  fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET').toUpperCase() === 'GET')
    .map(([input]) => String(input));

/** Pick `genre` from the Genre pill reading `pillValue`, as a parent does. */
async function pickGenre(pillValue: string, genre: string) {
  const pill = await screen.findByRole(
    'button',
    { name: `Genre: ${pillValue}` },
    { timeout: 5000 }
  );
  act(() => pill.focus());
  fireEvent.click(pill);
  fireEvent.click(await screen.findByRole('menuitem', { name: genre }));
}

/** Press the Genre page's Back. */
const pressBack = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));

describe('App: a Genre pick from the home, and Back', () => {
  it('opens the movie Genre page from Movies By genre, reads it, and Back lands on the home', async () => {
    renderApp('/');
    await screen.findByRole('region', { name: 'Horror' }, { timeout: 5000 });

    await pickGenre('All Genres', 'Horror');

    expect(pathname()).toBe('/genre/Horror');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Horror' })
    ).toBeDefined();
    await screen.findByRole('button', { name: 'Hollow Pines' });
    expect(reads().some((line) => line.startsWith('/api/genre/Horror'))).toBe(
      true
    );

    pressBack();

    await screen.findByRole('region', { name: 'Horror' });
    expect(url()).toBe('/');
    expect(
      screen.getByRole('button', { name: 'Genre: All Genres' })
    ).toBeDefined();
  });

  it('carries the sort alone from Movies All, and Back restores the search, rating and sort', async () => {
    stored = makeSettings({ movieRowView: 'all', seriesRowView: 'all' });
    const home = '/?q=hollow&rating=6&sort=a-z';
    renderApp(home);

    await pickGenre('All movies', 'Horror');

    expect(url()).toBe('/genre/Horror?sort=a-z');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Horror' })
    ).toBeDefined();

    pressBack();

    await waitFor(() => expect(url()).toBe(home));
    expect(
      await screen.findByRole('button', { name: 'Genre: All movies' })
    ).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Sort: Title (A–Z)' })
    ).toBeDefined();
  });

  it('opens the series Genre page from the Series tab, reads it, and Back lands on the tab', async () => {
    renderApp('/?tab=series');

    await pickGenre('All series', 'Drama');

    expect(pathname()).toBe('/genre/Drama');
    expect(new URLSearchParams(search() ?? '').get('tab')).toBe('series');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Drama' })
    ).toBeDefined();
    await screen.findByRole('button', { name: 'Lighthouse Keepers' });
    expect(
      reads().some((line) => line.startsWith('/api/series/genre/Drama'))
    ).toBe(true);

    pressBack();

    await waitFor(() => expect(url()).toBe('/?tab=series'));
    expect(
      await screen.findByRole('button', { name: 'Genre: All series' })
    ).toBeDefined();
  });

  it('encodes a name with a space and names it decoded on the Genre page', async () => {
    renderApp('/');

    await pickGenre('All Genres', 'Science Fiction');

    expect(pathname()).toBe('/genre/Science%20Fiction');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Science Fiction' })
    ).toBeDefined();
    expect(
      reads().some((line) => line.startsWith('/api/genre/Science%20Fiction'))
    ).toBe(true);
  });
});
