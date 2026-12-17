import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

import { LibraryFolders } from './LibraryFolders';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import type { LibraryFolder, LibraryTree as LibraryTreeRead } from '@/types';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeLibraryFolder } from '@/test-support/makeLibraryFolder/makeLibraryFolder';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';

/**
 * 85 — Library tree, Phase 7: "the peek on Library folders" (issue #800).
 *
 * _Titles in these folders_ under the group **Folders**, before the group
 * **Scan**: the **Library tree** in `peek` mode, read-only, scrolling within
 * 460px. A Title folder's press opens its movie or series page, a push; Back
 * from there finds the peek as it was left, its Library folder still open.
 *
 * The wire is a stubbed `fetch` answering by URL: the listed folders, the
 * Library tree, and no TMDB key.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

const LISTED: LibraryFolder[] = [
  makeLibraryFolder({ id: 'f1', path: MOVIES, titleCount: 2 }),
  makeLibraryFolder({ id: 'f2', path: SERIES, titleCount: 1 }),
];

const LIBRARY: LibraryTreeRead = {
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

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>();
  fetchMock.mockImplementation((input) => {
    const url = String(input);
    if (url === '/api/library-tree') {
      return Promise.resolve(okResponse(LIBRARY));
    }
    if (url === '/api/tmdb/key') {
      return Promise.resolve(okResponse({ key: null }));
    }
    return Promise.resolve(okResponse(LISTED));
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A title's page: only its own way back. */
function TitlePage({ name }: { name: string }) {
  const navigate = useNavigate();
  return (
    <>
      <p>{name}</p>
      <button type="button" onClick={() => navigate(-1)}>
        Back to the folders
      </button>
    </>
  );
}

function renderPage() {
  return render(
    <MemoryRouter
      initialEntries={['/', '/settings', '/settings/folders']}
      initialIndex={2}
    >
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <SnackbarProvider>
            <Routes>
              <Route path="/settings/folders" element={<LibraryFolders />} />
              <Route
                path="/movie/:id"
                element={<TitlePage name="the movie page" />}
              />
              <Route
                path="/series/:id"
                element={<TitlePage name="the series page" />}
              />
            </Routes>
            <LocationProbe />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const peek = () => screen.getByRole('tree');

const peekLoaded = () =>
  waitFor(() => expect(within(peek()).queryByText(MOVIES)).not.toBeNull());

async function openRoot(path: string, title: string) {
  fireEvent.click(within(peek()).getByText(path));
  await waitFor(() => expect(within(peek()).queryByText(title)).not.toBeNull());
}

/** The tree, or the nearest box around it, that holds a `max-height`. */
function scroller(): HTMLElement | null {
  let element: HTMLElement | null = peek();
  while (element !== null) {
    if (resolvedStyle(element)['max-height'] !== undefined) {
      return element;
    }
    element = element.parentElement;
  }
  return null;
}

describe('LibraryFolders — the peek', () => {
  it('draws Titles in these folders between the Folders and the Scan', async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.queryByText('Titles in these folders')).not.toBeNull()
    );
    await peekLoaded();

    const heading = screen.getByText('Titles in these folders');
    expect(comesBefore(screen.getByText('Folders'), heading)).toBe(true);
    expect(comesBefore(heading, peek())).toBe(true);
    expect(comesBefore(peek(), screen.getByText('Scan'))).toBe(true);
  });

  it('draws the tree read-only: no Select, no Library folders link, no menus', async () => {
    renderPage();
    await waitFor(() => expect(screen.queryByRole('tree')).not.toBeNull());
    await peekLoaded();
    await openRoot(MOVIES, 'Heat');

    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull();
    expect(screen.queryAllByRole('button', { name: /^More actions/ })).toEqual(
      []
    );
    expect(within(peek()).queryAllByRole('checkbox')).toEqual([]);
  });

  it('scrolls the peek within 460px', async () => {
    renderPage();
    await waitFor(() => expect(screen.queryByRole('tree')).not.toBeNull());
    await peekLoaded();

    const box = scroller();
    expect(box).not.toBeNull();
    expect(resolvedStyle(box as HTMLElement)['max-height']).toBe('460px');
    expect(resolvedStyle(box as HTMLElement)['overflow-y']).toBe('auto');
  });

  it("opens a movie's page on its press", async () => {
    renderPage();
    await waitFor(() => expect(screen.queryByRole('tree')).not.toBeNull());
    await peekLoaded();
    await openRoot(MOVIES, 'Heat');

    fireEvent.click(within(peek()).getByText('Heat'));

    await waitFor(() => expect(pathname()).toBe('/movie/m1'));
    expect(screen.getByText('the movie page')).toBeDefined();
  });

  it("opens a series' page on its press", async () => {
    renderPage();
    await waitFor(() => expect(screen.queryByRole('tree')).not.toBeNull());
    await peekLoaded();
    await openRoot(SERIES, 'Bluey');

    fireEvent.click(within(peek()).getByText('Bluey'));

    await waitFor(() => expect(pathname()).toBe('/series/s1'));
  });

  it('finds the peek as it was left on Back', async () => {
    renderPage();
    await waitFor(() => expect(screen.queryByRole('tree')).not.toBeNull());
    await peekLoaded();
    await openRoot(MOVIES, 'Heat');
    fireEvent.click(within(peek()).getByText('Heat'));
    await waitFor(() => expect(pathname()).toBe('/movie/m1'));

    fireEvent.click(
      screen.getByRole('button', { name: 'Back to the folders' })
    );

    await waitFor(() => expect(pathname()).toBe('/settings/folders'));
    await waitFor(() => expect(screen.queryByRole('tree')).not.toBeNull());
    await waitFor(() =>
      expect(within(peek()).queryByText('Heat')).not.toBeNull()
    );
    expect(within(peek()).getByText('Coco')).toBeDefined();
  });
});
