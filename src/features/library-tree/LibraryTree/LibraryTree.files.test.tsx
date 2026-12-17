import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

import { LibraryTree } from './LibraryTree';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { FolderIcon, ImageIcon, VideoIcon } from '@/primitives';
import type { LibraryTree as LibraryTreeRead, TitleFiles } from '@/types';
import { theme } from '@/styles/theme';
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
 * 85 — Library tree, Phase 4: "Title files" (issue #797).
 *
 * `<LibraryTree mode="manage">`'s Title folders open onto what FamilyFlix
 * holds for them. Opening Manage library is still one read; a Title folder's
 * **Title files** are read (`GET /api/library-tree/movies/:id` or
 * `/series/:id`) once, on its first open, and not again. A movie opens onto
 * its video and poster rows; a series onto its poster row and its Season
 * folder rows, each with its episode count, which open onto its episodes.
 * Each row's icon follows what it is on disk: `FolderIcon`, `VideoIcon`,
 * `ImageIcon`. An open series and its open seasons keep their place in the
 * **Tree memory**.
 *
 * The wire is a stubbed `fetch` answering by URL.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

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

const HEAT_FILES: TitleFiles = {
  files: [
    { name: 'Heat.1995.mkv', kind: 'video' },
    { name: 'poster.jpg', kind: 'image' },
  ],
  seasons: [],
};

const BLUEY_FILES: TitleFiles = {
  files: [{ name: 'folder-poster.jpg', kind: 'image' }],
  seasons: [
    {
      number: 1,
      folder: 'Season 01',
      files: [
        { name: 'Bluey - S01E01.mp4', kind: 'video' },
        { name: 'Bluey - S01E02.mp4', kind: 'video' },
      ],
    },
    {
      number: 2,
      folder: 'S2',
      files: [{ name: 'Bluey - S02E01.mp4', kind: 'video' }],
    },
  ],
};

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>((input) => {
    const url = String(input);
    if (url === '/api/library-tree') {
      return Promise.resolve(okResponse(LIBRARY));
    }
    if (url === '/api/library-tree/movies/m1') {
      return Promise.resolve(okResponse(HEAT_FILES));
    }
    if (url === '/api/library-tree/series/s1') {
      return Promise.resolve(okResponse(BLUEY_FILES));
    }
    return Promise.resolve(notFoundResponse());
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The app's navigation, reduced to a title's page and Back. */
function Nav() {
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => navigate('/movie/m1')}>
        open a title’s page
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        history step back
      </button>
    </>
  );
}

function renderTree() {
  return render(
    <MemoryRouter
      initialEntries={['/settings', '/settings/library']}
      initialIndex={1}
    >
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <Routes>
            <Route
              path="/settings/library"
              element={<LibraryTree mode="manage" />}
            />
            <Route path="/movie/:id" element={<p>the title’s page</p>} />
          </Routes>
          <Nav />
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const loaded = () =>
  waitFor(() => expect(screen.queryByText(MOVIES)).not.toBeNull());

/** The URLs asked of the wire, in order. */
const asked = () => fetchMock.mock.calls.map(([input]) => String(input));

/** The first `treeitem` whose words hold `text`. */
const row = (text: string): HTMLElement => {
  const found = screen
    .getAllByRole('treeitem')
    .find((item) => item.textContent?.includes(text) === true);
  if (found === undefined) {
    throw new Error(`no row holds ${text}`);
  }
  return found;
};

/** The rows drawn at a level, by their words. */
const rowsAt = (level: number) =>
  screen
    .queryAllByRole('treeitem')
    .filter((item) => item.getAttribute('aria-level') === String(level))
    .map((item) => item.textContent ?? '');

/** An icon's own drawing, to tell which icon a row shows. */
function drawingOf(icon: ReactElement): string {
  const { container, unmount } = render(icon);
  const drawing = container.querySelector('svg')?.innerHTML ?? '';
  unmount();
  return drawing;
}

/** The drawings of every icon a row shows. */
const iconsOf = (item: HTMLElement) =>
  Array.from(item.querySelectorAll('svg')).map((svg) => svg.innerHTML);

async function openMovies() {
  fireEvent.click(screen.getByText(MOVIES));
  await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());
}

async function openSeries() {
  fireEvent.click(screen.getByText(SERIES));
  await waitFor(() => expect(screen.queryByText('Bluey')).not.toBeNull());
}

describe('LibraryTree — reads', () => {
  it('opens on one read, then reads a Title folder’s files on its first open and not again', async () => {
    renderTree();
    await loaded();
    await openMovies();
    expect(asked()).toEqual(['/api/library-tree']);

    fireEvent.click(screen.getByText('Heat'));
    await screen.findByText('Heat.1995.mkv');
    fireEvent.click(screen.getByText('Heat'));
    await waitFor(() => expect(screen.queryByText('Heat.1995.mkv')).toBeNull());
    fireEvent.click(screen.getByText('Heat'));
    await screen.findByText('Heat.1995.mkv');

    expect(asked()).toEqual([
      '/api/library-tree',
      '/api/library-tree/movies/m1',
    ]);
  });

  it('reads a series by its own route', async () => {
    renderTree();
    await loaded();
    await openSeries();

    fireEvent.click(screen.getByText('Bluey'));
    await screen.findByText('Season 01');

    expect(asked()).toEqual([
      '/api/library-tree',
      '/api/library-tree/series/s1',
    ]);
  });
});

describe('LibraryTree — a movie’s files', () => {
  it('opens a Title folder onto its video and poster rows at level 3', async () => {
    renderTree();
    await loaded();
    await openMovies();

    fireEvent.click(screen.getByText('Heat'));
    await screen.findByText('Heat.1995.mkv');

    expect(row('Heat').getAttribute('aria-expanded')).toBe('true');
    expect(rowsAt(3)).toEqual(['Heat.1995.mkv', 'poster.jpg']);
    expect(row('Coco').getAttribute('aria-expanded')).toBe('false');
  });

  it('draws a video with the video icon and a poster with the picture icon', async () => {
    renderTree();
    await loaded();
    await openMovies();

    fireEvent.click(screen.getByText('Heat'));
    await screen.findByText('Heat.1995.mkv');

    expect(iconsOf(row('Heat.1995.mkv'))).toContain(
      drawingOf(<VideoIcon size={16} />)
    );
    expect(iconsOf(row('poster.jpg'))).toContain(
      drawingOf(<ImageIcon size={16} />)
    );
  });
});

describe('LibraryTree — a series’ Season folders', () => {
  it('opens a series onto its poster and its Season folders, each with its count', async () => {
    renderTree();
    await loaded();
    await openSeries();

    fireEvent.click(screen.getByText('Bluey'));
    await screen.findByText('Season 01');

    expect(rowsAt(3)).toEqual([
      'folder-poster.jpg',
      expect.stringContaining('Season 01'),
      expect.stringContaining('S2'),
    ]);
    expect(row('Season 01').textContent).toContain('2 episodes');
    expect(row('S2').textContent).toContain('1 episode');
    expect(row('Season 01').getAttribute('aria-expanded')).toBe('false');
    expect(iconsOf(row('Season 01'))).toContain(
      drawingOf(<FolderIcon size={16} />)
    );
  });

  it('opens a Season folder onto its episodes at level 4, and closes it again', async () => {
    renderTree();
    await loaded();
    await openSeries();
    fireEvent.click(screen.getByText('Bluey'));
    await screen.findByText('Season 01');

    fireEvent.click(screen.getByText('Season 01'));
    await screen.findByText('Bluey - S01E01.mp4');

    expect(row('Season 01').getAttribute('aria-expanded')).toBe('true');
    expect(rowsAt(4)).toEqual(['Bluey - S01E01.mp4', 'Bluey - S01E02.mp4']);
    expect(iconsOf(row('Bluey - S01E02.mp4'))).toContain(
      drawingOf(<VideoIcon size={16} />)
    );

    fireEvent.click(screen.getByText('Season 01'));
    await waitFor(() => expect(rowsAt(4)).toEqual([]));
  });
});

describe('LibraryTree — Tree memory', () => {
  it('keeps an open series and its open Season folder in their place on Back', async () => {
    renderTree();
    await loaded();
    await openSeries();
    fireEvent.click(screen.getByText('Bluey'));
    await screen.findByText('S2');
    fireEvent.click(screen.getByText('S2'));
    await screen.findByText('Bluey - S02E01.mp4');

    fireEvent.click(
      screen.getByRole('button', { name: 'open a title’s page' })
    );
    await screen.findByText('the title’s page');
    fireEvent.click(screen.getByRole('button', { name: 'history step back' }));
    await loaded();

    await screen.findByText('Bluey - S02E01.mp4');
    expect(row('Bluey').getAttribute('aria-expanded')).toBe('true');
    expect(row('S2').getAttribute('aria-expanded')).toBe('true');
    expect(row('Season 01').getAttribute('aria-expanded')).toBe('false');
  });
});
