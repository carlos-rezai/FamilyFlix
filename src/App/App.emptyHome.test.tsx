import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import App from './App';
import type { RowView } from '@/types';
import { fakeSyncApi } from '@/test-support/fakeSyncApi/fakeSyncApi';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeCurrentSync } from '@/test-support/makeCurrentSync/makeCurrentSync';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makeSeriesDetail } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';

/**
 * 94, Library sync, Phase 11 (issue #923): the **Empty home**, through the
 * real route table. A body that lands empty with nothing filtering it reads
 * `GET /api/titles/count`, `{ count }` over movies and series together, and
 * draws nothing until that answers: the Empty home at none, else the tab's own
 * line.
 */

const COUNT = '/api/titles/count';
const EMPTY_HOME = 'Your shelves are empty';

const FILM = makeMovie({ id: 'm1', title: 'Northwind' });
const { series: SHOW } = makeSeriesDetail();

const CONTINUE = { continuePlaylists: [], continueWatching: [] };
const NO_ROWS = { rows: [], favorites: [], other: null, ...CONTINUE };

/** What the server answers, moved by hand as titles come in. */
let wire: Record<string, unknown>;
let api: ReturnType<typeof fakeSyncApi>;
/** When set, the count is answered only once it resolves. */
let countHeld: Promise<void> | null;

beforeEach(() => {
  countHeld = null;
  wire = {
    '/api/settings': makeSettings(),
    '/api/home': NO_ROWS,
    '/api/movies': { movies: [], ...CONTINUE },
    '/api/series': { series: [], episodeCount: 0, ...CONTINUE },
    '/api/series/rows': NO_ROWS,
    '/api/playlists': [],
    '/api/genres': { total: 0, genres: [] },
    '/api/series/genres': { total: 0, genres: [] },
    '/api/library-folders': [],
    '/api/enrichment': { keySet: true, online: true },
    [COUNT]: { count: 0 },
  };
  api = fakeSyncApi({}, wire);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const answer = api.fetch(input, init);
      if (String(input) === COUNT) await countHeld;
      return answer;
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function openHome(entry = '/') {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
      <LocationProbe />
    </MemoryRouter>
  );
}

const emptyHome = () =>
  screen.findByRole('heading', { level: 1, name: EMPTY_HOME });

const countReads = () => api.calls.filter(({ path }) => path === COUNT).length;

/** What a tab says of itself when it has nothing to show. */
const OWN_LINES =
  /Your library is empty|0 series · 0 episodes|No playlists yet/;

describe('App: the home of a library with no title', () => {
  it.each<[string, string, RowView]>([
    ['Movies by genre', '/', 'genre'],
    ['Movies under All', '/', 'all'],
    ['Series by genre', '/?tab=series', 'genre'],
    ['Series under All', '/?tab=series', 'all'],
    ['Playlists', '/?tab=playlists', 'genre'],
  ])('is one message and one button on %s', async (_tab, entry, rowView) => {
    wire['/api/settings'] = makeSettings({
      movieRowView: rowView,
      seriesRowView: rowView,
    });
    openHome(entry);

    expect(await emptyHome()).toBeDefined();
    expect(
      screen.getByText('Add a folder to start filling your shelves.')
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'Add a folder' })).toBeDefined();
    expect(screen.queryByText(OWN_LINES)).toBeNull();
    for (const name of ['Movies', 'Series', 'Playlists', 'Settings']) {
      expect(screen.getByRole('button', { name })).toBeDefined();
    }
  });

  it('leads by keyboard to the path field, ready to type', async () => {
    openHome();
    await emptyHome();
    const add = screen.getByRole('button', { name: 'Add a folder' });

    for (let stop = 0; stop < 20 && document.activeElement !== add; stop += 1) {
      await userEvent.tab();
    }
    expect(document.activeElement).toBe(add);
    await userEvent.keyboard('{Enter}');

    const field = await screen.findByRole('textbox', { name: 'Add a folder' });
    expect(pathname()).toBe('/settings');
    await waitFor(() => expect(document.activeElement).toBe(field));
  });

  it('draws neither face until the count answers', async () => {
    let answer: () => void = () => undefined;
    countHeld = new Promise((resolve) => {
      answer = resolve;
    });
    openHome();
    await waitFor(() => expect(countReads()).toBe(1));

    expect(screen.queryByText(EMPTY_HOME)).toBeNull();
    expect(screen.queryByText(OWN_LINES)).toBeNull();

    await act(async () => answer());
    expect(await emptyHome()).toBeDefined();
  });

  it.each([
    [
      'film',
      '/',
      '/api/home',
      { ...NO_ROWS, rows: [{ genre: 'Drama', count: 1, movies: [FILM] }] },
      FILM.title,
    ],
    [
      'series',
      '/?tab=series',
      '/api/series',
      { series: [SHOW], episodeCount: 1, ...CONTINUE },
      SHOW.title,
    ],
  ])(
    'gives way to the shelves at the first %s a sync adds, the run still going',
    async (_kind, entry, path, filled, title) => {
      const live = makeCurrentSync({ done: 1, total: 12 });
      api.state.current = live;
      openHome(entry);
      await emptyHome();

      wire[path] = filled;
      wire[COUNT] = { count: 1 };
      api.state.current = { ...live, done: 2, added: 1 };

      expect(await screen.findByRole('button', { name: title })).toBeDefined();
      expect(screen.queryByText(EMPTY_HOME)).toBeNull();
    }
  );
});

describe('App: the home of a library that holds a title', () => {
  it('keeps an empty tab’s own line, and asks for the count only there', async () => {
    wire['/api/home'] = {
      ...NO_ROWS,
      rows: [{ genre: 'Drama', count: 1, movies: [FILM] }],
    };
    wire[COUNT] = { count: 1 };
    openHome();
    await screen.findByRole('button', { name: FILM.title });
    expect(countReads()).toBe(0);

    await userEvent.click(screen.getByRole('button', { name: 'Series' }));

    expect(await screen.findByText('0 series · 0 episodes')).toBeDefined();
    expect(countReads()).toBe(1);
    expect(screen.queryByText(EMPTY_HOME)).toBeNull();
  });
});
