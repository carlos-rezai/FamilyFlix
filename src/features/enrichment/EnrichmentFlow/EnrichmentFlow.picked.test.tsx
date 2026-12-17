import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { EnrichmentFlow } from './EnrichmentFlow';
import type {
  EnrichmentRun,
  EnrichmentSummary,
  LibraryTree,
  TitlePick,
} from '@/types';
import { theme } from '@/styles/theme';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import {
  createdResponse,
  notFoundResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 85 — Library tree, Phase 8: "Sync a Pick" (issue #801).
 *
 * The **Enrichment flow** holds the **Pick** of its _Pick titles_ scope.
 * Opened at `enrichPath({ picked: true, from: 'manage' })` with a `TitlePick`
 * as React Router location state, the **Bulk bar**'s hand-off, setup opens
 * on _Pick titles_, chosen, its tree's picks ticked from that state, and
 * waits for Start: _Sync N titles_ posts `scope: 'picked'` with the Pick's
 * `movieIds` and `seriesIds`. On a library Sync, choosing _Pick titles_ and
 * ticking titles in its tree is the Pick Start sends.
 *
 * The seam is `fetch` and the router, `EnrichmentFlow`'s own suites' harness.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

const SUMMARY: EnrichmentSummary = {
  total: 3,
  complete: 0,
  gaps: 3,
  lastSyncedAt: null,
  keySet: true,
  online: true,
  libraryFolders: [MOVIES, SERIES],
};

const LIBRARY: LibraryTree = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
  ],
  titles: [
    makeLibrarySeries({ id: 's1', title: 'Bluey', libraryFolderId: 'f2' }),
    makeLibraryMovie({ id: 'm2', title: 'Coco', libraryFolderId: 'f1' }),
    makeLibraryMovie({ id: 'm1', title: 'Heat', libraryFolderId: 'f1' }),
  ],
};

const PICK: TitlePick = { movieIds: ['m1'], seriesIds: ['s1'] };

const RUN: EnrichmentRun = {
  id: 'run-1',
  phase: 'running',
  scope: 'picked',
  startedAt: '2026-12-17T12:00:00.000Z',
  total: 2,
  done: 0,
  enriched: 0,
  currentItem: 'Heat',
  log: [],
  decisions: [],
  written: { sheet: false, posters: false },
};

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

const method = (init?: RequestInit) => (init?.method ?? 'GET').toUpperCase();
const path = (input: RequestInfo | URL) =>
  new URL(String(input), 'http://localhost').pathname;

const isStart = (input: RequestInfo | URL, init?: RequestInit) =>
  path(input) === '/api/enrichment' && method(init) === 'POST';

/** The body Start sent, once it has. */
function startBody(): Record<string, unknown> {
  const [, init] = fetchMock.mock.calls.find(([i, n]) => isStart(i, n)) ?? [];
  return JSON.parse(String(init?.body)) as Record<string, unknown>;
}

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>((input, init) => {
    const p = path(input);
    if (isStart(input, init)) {
      return Promise.resolve(createdResponse(RUN));
    }
    if (p === '/api/enrichment/current') {
      return Promise.resolve(notFoundResponse('No sync is running'));
    }
    if (p === '/api/enrichment' && method(init) === 'GET') {
      return Promise.resolve(okResponse(SUMMARY));
    }
    if (p === '/api/library-tree') {
      return Promise.resolve(okResponse(LIBRARY));
    }
    if (p === '/api/tmdb/key') {
      return Promise.resolve(okResponse({ key: '0123456789abcdef' }));
    }
    return Promise.resolve(notFoundResponse('Not found'));
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** An entry of the flow: a URL, or a location carrying its state. */
type Entry = string | { pathname: string; search: string; state: TitlePick };

/** The flow at `entry`, Manage library behind it. */
function renderFlow(entry: Entry) {
  const history = ['/settings', '/settings/library', entry];
  return render(
    <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <SnackbarProvider>
            <Routes>
              <Route path="/settings" element={<p>the settings hub</p>} />
              <Route
                path="/settings/library"
                element={<p>the library tree</p>}
              />
              <Route path="/enrich" element={<EnrichmentFlow />} />
            </Routes>
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

/** The Bulk bar's push: `enrichPath({ picked: true, from: 'manage' })`. */
const FROM_BULK_BAR: Entry = {
  pathname: '/enrich',
  search: '?picked=1&from=manage',
  state: PICK,
};

const pickCard = () =>
  screen.findByRole('radio', { name: /^Pick titles/ }, { timeout: 2000 });

const treeLoaded = () =>
  waitFor(() => expect(screen.queryByText(MOVIES)).not.toBeNull());

async function openMovies() {
  fireEvent.click(screen.getByText(MOVIES));
  await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());
}

const checked = (name: string) =>
  screen.getByRole('checkbox', { name }).getAttribute('aria-checked');

describe('EnrichmentFlow — a Pick from the Bulk bar', () => {
  it('opens on Pick titles, chosen, counting the Pick', async () => {
    renderFlow(FROM_BULK_BAR);

    const card = await pickCard();

    expect(card.getAttribute('aria-checked')).toBe('true');
    expect(card.textContent).toContain(
      '2 titles picked from your Library folders'
    );
  });

  it('draws the tree with the picks ticked', async () => {
    renderFlow(FROM_BULK_BAR);
    await pickCard();
    await treeLoaded();
    await openMovies();

    expect(checked('Pick “Heat”')).toBe('true');
    expect(checked('Pick “Coco”')).toBe('false');
  });

  it('reads Sync 2 titles on Start', async () => {
    renderFlow(FROM_BULK_BAR);
    await pickCard();

    expect(screen.getByRole('button', { name: 'Sync 2 titles' })).toBeDefined();
  });

  it('posts the picked scope with the Pick’s movies and series on Start', async () => {
    renderFlow(FROM_BULK_BAR);
    await pickCard();

    fireEvent.click(screen.getByRole('button', { name: 'Sync 2 titles' }));

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([i, n]) => isStart(i, n))).toBe(true)
    );
    const body = startBody();
    expect(body.scope).toBe('picked');
    expect(body.movieIds).toEqual(['m1']);
    expect(body.seriesIds).toEqual(['s1']);
    expect(body.movieId).toBeUndefined();
  });
});

describe('EnrichmentFlow — Pick titles on a library Sync', () => {
  it('sends the titles ticked in its tree', async () => {
    renderFlow('/enrich');
    fireEvent.click(await pickCard());
    await treeLoaded();
    await openMovies();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Pick “Coco”' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Sync 1 title' })
    );

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([i, n]) => isStart(i, n))).toBe(true)
    );
    const body = startBody();
    expect(body.scope).toBe('picked');
    expect(body.movieIds).toEqual(['m2']);
    expect(body.seriesIds).toEqual([]);
  });

  it('counts the ticks on its card', async () => {
    renderFlow('/enrich');
    fireEvent.click(await pickCard());
    await treeLoaded();

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Pick all 2 titles in D:\\Movies' })
    );

    await waitFor(async () =>
      expect((await pickCard()).textContent).toContain(
        '2 titles picked from your Library folders'
      )
    );
  });
});
