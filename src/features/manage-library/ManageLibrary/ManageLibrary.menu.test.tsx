import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { ManageLibrary } from './ManageLibrary';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import type { LibraryTree } from '@/types';
import { theme } from '@/styles/theme';
import {
  LocationProbe,
  navigationType,
  pathname,
  url,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 85 — Library tree, Phase 5: "one title's ⋯ menu" (issue #798).
 *
 * The navigation `ManageLibrary` hands the **Library tree**:
 *
 * - _Edit details_ pushes the **Movie form**'s edit, `/add?movie=<id>` or
 *   `/add?series=<id>`, and the form's Save (`useGoBack`, a **History
 *   step**) returns to the tree as it was left: the same folder open, from
 *   the **Tree memory**.
 * - _Sync with TMDB_ pushes the **Enrichment flow** **Started on arrival**,
 *   `enrichPath({ movie | series, start: true, from: 'manage' })`, with no
 *   title page between it and the tree.
 * - The toolbar's _Library folders_ pushes the **Library folders page**.
 *
 * The wire is a stubbed `fetch` answering `GET /api/library-tree`.
 */

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

const LIBRARY: LibraryTree = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
  ],
  titles: [
    makeLibrarySeries({ id: 's1', title: 'Bluey', libraryFolderId: 'f2' }),
    makeLibraryMovie({ id: 'm1', title: 'Heat', libraryFolderId: 'f1' }),
  ],
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(okResponse(LIBRARY)))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The Movie form, reduced to its Save: a `useGoBack`, as the form's is. */
function FormStub() {
  const goBack = useGoBack('/');
  return (
    <button type="button" onClick={goBack}>
      Save
    </button>
  );
}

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
              <Route
                path="/settings/folders"
                element={<p>the library folders page</p>}
              />
              <Route path="/add" element={<FormStub />} />
              <Route path="/movie/:id" element={<p>the movie page</p>} />
              <Route path="/series/:id" element={<p>the series page</p>} />
              <Route path="/enrich" element={<p>the enrichment flow</p>} />
            </Routes>
            <LocationProbe withBack />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const loaded = () =>
  waitFor(() => expect(screen.queryByText(MOVIES)).not.toBeNull());

async function openFolder(path: string, title: string) {
  fireEvent.click(screen.getByText(path));
  await waitFor(() => expect(screen.queryByText(title)).not.toBeNull());
}

function choose(title: string, entry: string) {
  const more = screen.getByRole('button', {
    name: `More actions for “${title}”`,
  });
  more.focus();
  fireEvent.click(more);
  fireEvent.click(screen.getByRole('menuitem', { name: entry }));
}

describe('ManageLibrary — Edit details', () => {
  it('pushes the Movie form’s edit for a film', async () => {
    renderPage();
    await loaded();
    await openFolder(MOVIES, 'Heat');

    choose('Heat', 'Edit details');

    expect(url()).toBe('/add?movie=m1');
    expect(navigationType()).toBe('PUSH');
  });

  it('pushes the Movie form’s series edit for a show', async () => {
    renderPage();
    await loaded();
    await openFolder(SERIES, 'Bluey');

    choose('Bluey', 'Edit details');

    expect(url()).toBe('/add?series=s1');
    expect(navigationType()).toBe('PUSH');
  });

  it('returns to the tree as it was left on the form’s Save', async () => {
    renderPage();
    await loaded();
    await openFolder(MOVIES, 'Heat');
    choose('Heat', 'Edit details');

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(url()).toBe('/settings/library');
    expect(navigationType()).toBe('POP');
    await loaded();
    // The Movies folder still open: Heat's Title folder drawn under it.
    expect(screen.getByText('Heat')).toBeDefined();
    expect(screen.queryByText('Bluey')).toBeNull();
  });
});

describe('ManageLibrary — Sync with TMDB', () => {
  it('pushes the flow started on arrival for a film, from Manage library', async () => {
    renderPage();
    await loaded();
    await openFolder(MOVIES, 'Heat');

    choose('Heat', 'Sync with TMDB');

    expect(url()).toBe('/enrich?movie=m1&start=1&from=manage');
    expect(navigationType()).toBe('PUSH');
    expect(screen.getByText('the enrichment flow')).toBeDefined();
  });

  it('pushes the flow started on arrival for a show, from Manage library', async () => {
    renderPage();
    await loaded();
    await openFolder(SERIES, 'Bluey');

    choose('Bluey', 'Sync with TMDB');

    expect(url()).toBe('/enrich?series=s1&start=1&from=manage');
  });

  it('leaves the tree right behind the flow, no title page between', async () => {
    renderPage();
    await loaded();
    await openFolder(MOVIES, 'Heat');
    choose('Heat', 'Sync with TMDB');

    // The probe's own Back: one history step, as the flow's Finish takes.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(url()).toBe('/settings/library');
    expect(navigationType()).toBe('POP');
    await loaded();
  });
});

describe('ManageLibrary — the toolbar’s Library folders', () => {
  it('pushes the Library folders page', async () => {
    renderPage();
    await loaded();

    fireEvent.click(screen.getByRole('button', { name: 'Library folders' }));

    expect(pathname()).toBe('/settings/folders');
    expect(navigationType()).toBe('PUSH');
    expect(screen.getByText('the library folders page')).toBeDefined();
  });
});
