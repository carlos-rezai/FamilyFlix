import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { ManageLibrary } from './ManageLibrary';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import type { LibraryTitle, LibraryTree } from '@/types';
import { theme } from '@/styles/theme';
import { drawnStars } from '@/test-support/drawnStars/drawnStars';
import {
  LocationProbe,
  navigationType,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 85 — Library tree, Phase 1: "the tree on Manage library, read-only"
 * (issue #794).
 *
 * The **Manage library page**'s organism at `/settings/library`: the
 * maintainer header — Back through `useGoBack('/settings')`, _Manage
 * library_ and the new lede — over `<LibraryTree mode="manage">`, its one
 * read `GET /api/library-tree`. **Blank until it lands**; on arrival every
 * Library folder row is drawn and every one is closed. A folder row's press
 * opens it onto its Title folder rows: the title, its year or **Year
 * range**, `★ 7.4` by the **Shown rating**'s **Score label** (nothing when
 * unrated, _Fill in ratings from TMDB_ honoured), its folder name, the
 * Linked / Copied badge, its counts, its **Details state** and, unreachable,
 * the danger line. The tabs and `?tab=` are retired: a `?tab=` URL still
 * opens the tree.
 *
 * The wire is a stubbed `fetch` answering `GET /api/library-tree`.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';
const MEDIA = 'C:\\FamilyFlix\\media';

const LIBRARY: LibraryTree = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
    { id: null, path: MEDIA, reachable: true, scanned: true },
  ],
  titles: [
    makeLibrarySeries({ id: 's1', title: 'Bluey', libraryFolderId: 'f2' }),
    makeLibraryMovie({ id: 'm1', title: 'Coco', libraryFolderId: null }),
    makeLibraryMovie({ id: 'm2', title: 'Heat', libraryFolderId: 'f1' }),
  ],
};

/** Answer the tree read with `tree`. */
function serve(tree: LibraryTree = LIBRARY) {
  fetchMock.mockImplementation(() => Promise.resolve(okResponse(tree)));
}

/** One listed folder, `D:\Movies`, holding exactly `titles`. */
function serveFolderOf(...titles: LibraryTitle[]) {
  serve({
    folders: [{ id: 'f1', path: MOVIES, reachable: true, scanned: true }],
    titles: titles.map((title) => ({ ...title, libraryFolderId: 'f1' })),
  });
}

/** Opened from Settings by default: the history the Settings row leaves. */
function renderPage(
  history: string[] = ['/', '/settings', '/settings/library'],
  tmdbRatings: boolean | null = false
) {
  return render(
    <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings })}
        >
          <SnackbarProvider>
            <Routes>
              <Route path="/" element={<p>the browse home</p>} />
              <Route path="/settings" element={<p>the settings hub</p>} />
              <Route path="/settings/library" element={<ManageLibrary />} />
            </Routes>
            <LocationProbe />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

/** Wait for the read to have landed: the first folder row is drawn. */
const loaded = (path = MOVIES) =>
  waitFor(() => expect(screen.queryByText(path)).not.toBeNull());

/** Press a folder row open by its path. */
const openFolder = (path = MOVIES) => fireEvent.click(screen.getByText(path));

describe('ManageLibrary — the header', () => {
  it('draws Back, the heading Manage library and the new lede', async () => {
    serve();
    renderPage();
    await loaded();

    expect(screen.getByRole('button', { name: 'Back' })).toBeDefined();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Manage library' })
    ).toBeDefined();
    expect(
      screen.getByText(
        'Every title in your library, folder by folder. Find one, then edit its details, clear them, or delete it. Pick several to do it to all of them.'
      )
    ).toBeDefined();
  });
});

describe('ManageLibrary — Back', () => {
  it('steps back when there is an entry behind the page', async () => {
    serve();
    renderPage();
    await loaded();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(pathname()).toBe('/settings');
    expect(navigationType()).toBe('POP');
  });

  it('lands on /settings when there is nothing behind the page', async () => {
    serve();
    renderPage(['/settings/library']);
    await loaded();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(pathname()).toBe('/settings');
    expect(navigationType()).toBe('PUSH');
    expect(screen.getByText('the settings hub')).toBeDefined();
  });
});

describe('ManageLibrary — the read', () => {
  it('reads GET /api/library-tree', async () => {
    serve();
    renderPage();
    await loaded();

    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('/api/library-tree');
  });
});

describe('ManageLibrary — blank until it lands', () => {
  it('draws nothing under the header while the read is pending', () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => undefined));
    renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Manage library' })
    ).toBeDefined();
    expect(screen.queryByText(MOVIES)).toBeNull();
    expect(screen.queryByText('No Library folders yet.')).toBeNull();
  });

  it('draws nothing under the header when the read fails', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(serverErrorResponse()));
    renderPage();

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByText(MOVIES)).toBeNull();
    expect(screen.queryByText('No Library folders yet.')).toBeNull();
  });
});

describe('ManageLibrary — the roots, all collapsed on arrival', () => {
  it('draws every Library folder row, then Added in FamilyFlix, in the read’s order', async () => {
    serve();
    renderPage();
    await loaded();

    const movies = screen.getByText(MOVIES);
    const series = screen.getByText(SERIES);
    const added = screen.getByText('Added in FamilyFlix');
    expect(
      movies.compareDocumentPosition(series) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      series.compareDocumentPosition(added) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.getByText(MEDIA)).toBeDefined();
  });

  it('draws no Title folder on arrival', async () => {
    serve();
    renderPage();
    await loaded();

    expect(screen.queryByText('Heat')).toBeNull();
    expect(screen.queryByText('Bluey')).toBeNull();
    expect(screen.queryByText('Coco')).toBeNull();
  });

  it('draws each folder’s title count', async () => {
    serve();
    renderPage();
    await loaded();

    expect(screen.getAllByText('1 title')).toHaveLength(3);
  });

  it('draws Not scanned yet, and Can’t be reached right now', async () => {
    serve({
      folders: [
        { id: 'f1', path: MOVIES, reachable: true, scanned: false },
        { id: 'f2', path: SERIES, reachable: false, scanned: true },
      ],
      titles: [],
    });
    renderPage();
    await loaded();

    expect(screen.getByText('Not scanned yet')).toBeDefined();
    expect(screen.getByText('Can’t be reached right now')).toBeDefined();
  });

  it('draws No Library folders yet. on a library with no root', async () => {
    serve({ folders: [], titles: [] });
    renderPage();

    expect(await screen.findByText('No Library folders yet.')).toBeDefined();
  });

  it('opens a folder onto its own Title folders on a press, and closes it on another', async () => {
    serve();
    renderPage();
    await loaded();

    openFolder();
    expect(screen.getByText('Heat')).toBeDefined();
    expect(screen.queryByText('Bluey')).toBeNull();

    openFolder();
    expect(screen.queryByText('Heat')).toBeNull();
  });

  it('opens an empty folder onto its note', async () => {
    serve({
      folders: [{ id: 'f1', path: MOVIES, reachable: true, scanned: true }],
      titles: [],
    });
    renderPage();
    await loaded();

    openFolder();

    expect(screen.getByText('Nothing in this folder.')).toBeDefined();
  });

  it('still opens the tree at a retired ?tab= URL', async () => {
    serve();
    renderPage(['/', '/settings', '/settings/library?tab=series']);

    await loaded();
    expect(screen.getByText(SERIES)).toBeDefined();
  });
});

describe('ManageLibrary — a Title folder row', () => {
  it('draws the title, year, folder name, badge, counts and Details state', async () => {
    serveFolderOf(
      makeLibraryMovie({
        title: 'Heat',
        year: 1995,
        folderName: 'Heat (1995)',
        linkedFiles: 'folder',
        files: 2,
        details: 'synced',
      })
    );
    renderPage();
    await loaded();

    openFolder();

    expect(screen.getByText('Heat')).toBeDefined();
    expect(screen.getByText('1995')).toBeDefined();
    expect(screen.getByText('Heat (1995)')).toBeDefined();
    expect(screen.getByText('Linked')).toBeDefined();
    expect(screen.getByText('2 files')).toBeDefined();
    expect(screen.getByText('Synced with TMDB')).toBeDefined();
  });

  it('draws a show’s Year range, Copied, and its season and episode counts', async () => {
    serveFolderOf(
      makeLibrarySeries({
        title: 'Harbor and Vine',
        year: 2019,
        endYear: 2023,
        seasons: 2,
        episodes: 18,
      })
    );
    renderPage();
    await loaded();

    openFolder();

    expect(screen.getByText('2019–2023')).toBeDefined();
    expect(screen.getByText('Copied')).toBeDefined();
    expect(screen.getByText('2 seasons · 18 episodes')).toBeDefined();
  });

  it('draws the danger line for an unreachable title', async () => {
    serveFolderOf(makeLibraryMovie({ linkedFiles: 'unreachable' }));
    renderPage();
    await loaded();

    openFolder();

    expect(screen.getByText('Can’t be reached right now')).toBeDefined();
  });
});

describe('ManageLibrary — the rating', () => {
  /** The Score labels drawn: `7.4`-shaped text. */
  const scoreLabels = () => screen.queryAllByText(/^\d+\.\d$/);

  it('prints no star and no score for an unrated title', async () => {
    serveFolderOf(makeLibraryMovie({ rating: null, tmdbScore: null }));
    const { container } = renderPage();
    await loaded();

    openFolder();

    expect(screen.getByText('Coco')).toBeDefined();
    expect(drawnStars(container)).toHaveLength(0);
    expect(scoreLabels()).toHaveLength(0);
  });

  it('prints ★ and the Score label for a household rating', async () => {
    serveFolderOf(makeLibraryMovie({ rating: 7 }));
    const { container } = renderPage();
    await loaded();

    openFolder();

    expect(drawnStars(container)).toHaveLength(1);
    expect(screen.getByText('7.0')).toBeDefined();
  });

  it('prints ★ 7.4 for a TMDB score while Fill in ratings from TMDB is on', async () => {
    serveFolderOf(makeLibraryMovie({ rating: null, tmdbScore: 7.4 }));
    const { container } = renderPage(undefined, true);
    await loaded();

    openFolder();

    expect(drawnStars(container)).toHaveLength(1);
    expect(screen.getByText('7.4')).toBeDefined();
  });

  it('prints nothing for a TMDB score while Fill in ratings from TMDB is off', async () => {
    serveFolderOf(makeLibraryMovie({ rating: null, tmdbScore: 6.6 }));
    const { container } = renderPage(undefined, false);
    await loaded();

    openFolder();

    expect(screen.getByText('Coco')).toBeDefined();
    expect(drawnStars(container)).toHaveLength(0);
    expect(scoreLabels()).toHaveLength(0);
  });

  it('prints the household rating over a TMDB score', async () => {
    serveFolderOf(makeLibraryMovie({ rating: 5, tmdbScore: 6.6 }));
    renderPage(undefined, true);
    await loaded();

    openFolder();

    expect(screen.getByText('5.0')).toBeDefined();
    expect(screen.queryByText('6.6')).toBeNull();
  });
});
