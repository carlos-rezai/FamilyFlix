import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { EnrichmentFlow } from './EnrichmentFlow';
import type { EnrichmentRun, EnrichmentSummary } from '@/types';
import { theme } from '@/styles/theme';
import {
  LocationProbe,
  navigationType,
  pathname,
  search,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makeSeriesDetail } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import {
  createdResponse,
  notFoundResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';

/**
 * 85 — Library tree, Phase 5: "one title's ⋯ menu" (issue #798).
 *
 * A title's ⋯ → _Sync with TMDB_ on Manage library opens the **Enrichment
 * flow** at `enrichPath({ movie | series, start: true, from: 'manage' })`:
 * **Started on arrival**, as from a title's page, but review's Finish reads
 * _Back to Manage library_ and goes one step back, onto the tree it was
 * opened from, never onto the title.
 *
 * The seam is `fetch` and the router, `EnrichmentFlow`'s own suites'
 * harness. Polling is real time, 500 ms a poll.
 */

const MOVIE_ID = 'm1';
const SHOW_ID = 's1';
const TREE = '/settings/library';

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

const SUMMARY: EnrichmentSummary = {
  total: 2,
  complete: 0,
  gaps: 2,
  lastSyncedAt: null,
  keySet: true,
  online: true,
  libraryFolders: [],
};

function makeRun(
  kind: 'movie' | 'series',
  overrides: Partial<EnrichmentRun> = {}
): EnrichmentRun {
  return {
    id: 'run-1',
    phase: 'running',
    scope: 'single',
    ...(kind === 'movie' ? { movieId: MOVIE_ID } : { seriesId: SHOW_ID }),
    startedAt: '2026-12-17T12:00:00.000Z',
    total: 1,
    done: 0,
    enriched: 0,
    currentItem: 'Heat',
    log: [],
    decisions: [],
    written: { sheet: false, posters: false },
    ...overrides,
  };
}

const method = (init?: RequestInit) => (init?.method ?? 'GET').toUpperCase();
const path = (input: RequestInfo | URL) =>
  new URL(String(input), 'http://localhost').pathname;

const isStart = (input: RequestInfo | URL, init?: RequestInit) =>
  path(input) === '/api/enrichment' && method(init) === 'POST';

/**
 * A server with a film and a show, a key and a connection. The current run
 * is `404` until Start answers `201`; every read after that answers the run
 * in review.
 */
function serve(kind: 'movie' | 'series') {
  let started = false;
  fetchMock.mockImplementation((input, init) => {
    const p = path(input);
    if (isStart(input, init)) {
      started = true;
      return Promise.resolve(createdResponse(makeRun(kind)));
    }
    if (p === '/api/enrichment/current' && method(init) === 'GET') {
      return Promise.resolve(
        started
          ? okResponse(
              makeRun(kind, {
                phase: 'review',
                done: 1,
                enriched: 1,
                currentItem: null,
              })
            )
          : notFoundResponse('No sync is running')
      );
    }
    if (p === '/api/enrichment' && method(init) === 'GET') {
      return Promise.resolve(okResponse(SUMMARY));
    }
    if (p === '/api/tmdb/key') {
      return Promise.resolve(okResponse({ key: '0123456789abcdef' }));
    }
    if (p === `/api/movies/${MOVIE_ID}`) {
      return Promise.resolve(
        okResponse(makeMovie({ id: MOVIE_ID, title: 'Heat', year: 1995 }))
      );
    }
    if (p === `/api/series/${SHOW_ID}`) {
      return Promise.resolve(
        okResponse(
          makeSeriesDetail([['unwatched']], { id: SHOW_ID, title: 'Bluey' })
        )
      );
    }
    return Promise.resolve(notFoundResponse('Not found'));
  });
}

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The flow opened from the tree: Manage library behind it. */
function renderFlow(entry: string) {
  const history = ['/settings', TREE, entry];
  return render(
    <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <Routes>
            <Route path="/settings" element={<p>the settings hub</p>} />
            <Route path={TREE} element={<p>the library tree</p>} />
            <Route path="/movie/:id" element={<p>the movie page</p>} />
            <Route path="/series/:id" element={<p>the series page</p>} />
            <Route path="/enrich" element={<EnrichmentFlow />} />
          </Routes>
          <LocationProbe />
        </SnackbarProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const finish = () =>
  screen.findByRole(
    'button',
    { name: 'Back to Manage library' },
    { timeout: 4000 }
  );

describe('EnrichmentFlow — a one-movie Sync from Manage library', () => {
  it('starts on arrival, for this movie', async () => {
    serve('movie');
    renderFlow(`/enrich?movie=${MOVIE_ID}&start=1&from=manage`);

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([i, n]) => isStart(i, n))).toBe(true)
    );
    const [, init] = fetchMock.mock.calls.find(([i, n]) => isStart(i, n)) ?? [];
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.scope).toBe('single');
    expect(body.movieId).toBe(MOVIE_ID);
  });

  it('keeps from=manage when it drops start from the URL', async () => {
    serve('movie');
    renderFlow(`/enrich?movie=${MOVIE_ID}&start=1&from=manage`);

    await waitFor(() => {
      const params = new URLSearchParams(search() ?? '');
      expect(params.get('start')).toBeNull();
      expect(params.get('from')).toBe('manage');
    });
  });

  it('reads Back to Manage library on review’s Finish, not Back to the movie', async () => {
    serve('movie');
    renderFlow(`/enrich?movie=${MOVIE_ID}&start=1&from=manage`);

    expect(await finish()).toBeDefined();
    expect(
      screen.queryByRole('button', { name: 'Back to the movie' })
    ).toBeNull();
  });

  it('goes one step back onto the tree on Finish', async () => {
    serve('movie');
    renderFlow(`/enrich?movie=${MOVIE_ID}&start=1&from=manage`);

    fireEvent.click(await finish());

    expect(pathname()).toBe(TREE);
    expect(navigationType()).toBe('POP');
    expect(screen.getByText('the library tree')).toBeDefined();
  });
});

describe('EnrichmentFlow — a one-series Sync from Manage library', () => {
  it('reads Back to Manage library on review’s Finish, not Back to the series', async () => {
    serve('series');
    renderFlow(`/enrich?series=${SHOW_ID}&start=1&from=manage`);

    expect(await finish()).toBeDefined();
    expect(
      screen.queryByRole('button', { name: 'Back to the series' })
    ).toBeNull();
  });

  it('goes one step back onto the tree on Finish', async () => {
    serve('series');
    renderFlow(`/enrich?series=${SHOW_ID}&start=1&from=manage`);

    fireEvent.click(await finish());

    expect(pathname()).toBe(TREE);
    expect(navigationType()).toBe('POP');
  });
});
