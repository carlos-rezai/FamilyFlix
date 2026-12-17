import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { ManageLibrary } from './ManageLibrary';
import { EnrichmentFlow } from '@/features/enrichment/EnrichmentFlow/EnrichmentFlow';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import type { EnrichmentSummary, LibraryTree } from '@/types';
import { theme } from '@/styles/theme';
import {
  LocationProbe,
  navigationType,
  url,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import {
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
 * The **Bulk bar**'s _Sync with TMDB_ on Manage library pushes
 * `enrichPath({ picked: true, from: 'manage' })` with the **Pick** as React
 * Router location state, the app's first use of it: the **Enrichment flow**
 * opens on _Pick titles_ with the picks already ticked, nothing started. Its
 * Back is a **History step** onto Manage library as it was left, from the
 * **Tree memory**: Select on, the same folders open, the picks and the bar.
 *
 * The real page and the real flow over one router; the wire a stubbed
 * `fetch` answering by path.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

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

const SUMMARY: EnrichmentSummary = {
  total: 3,
  complete: 0,
  gaps: 3,
  lastSyncedAt: null,
  keySet: true,
  online: true,
  libraryFolders: [MOVIES, SERIES],
};

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

const method = (init?: RequestInit) => (init?.method ?? 'GET').toUpperCase();
const path = (input: RequestInfo | URL) =>
  new URL(String(input), 'http://localhost').pathname;

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>((input, init) => {
    const p = path(input);
    if (p === '/api/library-tree') {
      return Promise.resolve(okResponse(LIBRARY));
    }
    if (p === '/api/enrichment' && method(init) === 'GET') {
      return Promise.resolve(okResponse(SUMMARY));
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

/** The location's state, as the flow is handed it. */
function StateProbe() {
  const { state } = useLocation() as { state: unknown };
  return <div data-testid="state">{JSON.stringify(state ?? null)}</div>;
}

const locationState = () =>
  JSON.parse(screen.getByTestId('state').textContent ?? 'null') as unknown;

/** Opened from Settings, as the Manage library row does. */
function renderPage() {
  return render(
    <MemoryRouter
      initialEntries={['/', '/settings', '/settings/library']}
      initialIndex={2}
    >
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <SnackbarProvider>
            <Routes>
              <Route path="/settings" element={<p>the settings hub</p>} />
              <Route path="/settings/library" element={<ManageLibrary />} />
              <Route path="/enrich" element={<EnrichmentFlow />} />
            </Routes>
            <LocationProbe />
            <StateProbe />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const treeLoaded = () =>
  waitFor(() => expect(screen.queryByText(MOVIES)).not.toBeNull());

async function open(folder: string, title: string) {
  fireEvent.click(screen.getByText(folder));
  await waitFor(() => expect(screen.queryByText(title)).not.toBeNull());
}

const checked = (name: string) =>
  screen.getByRole('checkbox', { name }).getAttribute('aria-checked');

const bar = () => screen.queryByRole('region', { name: 'Selection' });

/** Select on, Movies and Series open, Heat and Bluey picked. */
async function pickHeatAndBluey() {
  renderPage();
  await treeLoaded();
  fireEvent.click(screen.getByRole('button', { name: 'Select' }));
  await open(MOVIES, 'Heat');
  await open(SERIES, 'Bluey');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Pick “Heat”' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Pick “Bluey”' }));
  await waitFor(() => expect(bar()).not.toBeNull());
}

/** The Bulk bar's _Sync with TMDB_ pressed. */
function syncThePick() {
  fireEvent.click(
    within(bar() as HTMLElement).getByRole('button', {
      name: 'Sync with TMDB',
    })
  );
}

const pickCard = () =>
  screen.findByRole('radio', { name: /^Pick titles/ }, { timeout: 2000 });

describe('ManageLibrary — the Bulk bar’s Sync with TMDB', () => {
  it('pushes the flow on picked, from Manage library', async () => {
    await pickHeatAndBluey();

    syncThePick();

    expect(url()).toBe('/enrich?picked=1&from=manage');
    expect(navigationType()).toBe('PUSH');
  });

  it('hands the Pick over as location state, never in the URL', async () => {
    await pickHeatAndBluey();

    syncThePick();

    expect(locationState()).toEqual({ movieIds: ['m1'], seriesIds: ['s1'] });
  });

  it('opens Sync on Pick titles, chosen, with the picks ticked', async () => {
    await pickHeatAndBluey();

    syncThePick();
    const card = await pickCard();

    expect(card.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('button', { name: 'Sync 2 titles' })).toBeDefined();
    await treeLoaded();
    await open(MOVIES, 'Heat');
    expect(checked('Pick “Heat”')).toBe('true');
    expect(checked('Pick “Coco”')).toBe('false');
  });

  it('starts nothing on arrival', async () => {
    await pickHeatAndBluey();

    syncThePick();
    await pickCard();

    expect(
      fetchMock.mock.calls.some(
        ([input, init]) =>
          path(input) === '/api/enrichment' && method(init) === 'POST'
      )
    ).toBe(false);
  });
});

describe('ManageLibrary — Back from the picked Sync', () => {
  it('steps back onto Manage library', async () => {
    await pickHeatAndBluey();
    syncThePick();
    await pickCard();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(url()).toBe('/settings/library');
    expect(navigationType()).toBe('POP');
  });

  it('finds the tree as it was left, picks and all', async () => {
    await pickHeatAndBluey();
    syncThePick();
    await pickCard();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await treeLoaded();

    expect(screen.getByRole('button', { name: 'Done' })).toBeDefined();
    expect(checked('Pick “Heat”')).toBe('true');
    expect(checked('Pick “Bluey”')).toBe('true');
    expect(checked('Pick “Coco”')).toBe('false');
    expect(
      within(bar() as HTMLElement).getByText('2 titles picked')
    ).toBeDefined();
  });
});
