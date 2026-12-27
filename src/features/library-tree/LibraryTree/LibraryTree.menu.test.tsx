import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { LibraryTree } from './LibraryTree';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import type { LibraryTitle, LibraryTree as LibraryTreeRead } from '@/types';
import { theme } from '@/styles/theme';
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
 * 85, Library tree, Phase 5 (issue #798): `<LibraryTree mode="manage">` draws
 * one ⋯ per Title folder, _More actions for “Heat”_, holding _Edit details_,
 * _Fetch details_, _Clear details_ and _Delete…_ in that order, each with its
 * hint; _Clear details_ is disabled for a title with _No details_. A Library
 * folder row has no menu; the toolbar's _Library folders_ link reaches
 * `onOpenFolders`.
 *
 * _Edit details_ and _Fetch details_ hand the title to the host's `onEdit`
 * and `onFetchDetails`. _Clear details_ opens the **Clear dialog** and
 * _Delete…_ the **Delete dialog**, each reading exactly as today's. A Clear
 * confirmed posts a one-title **Pick** to `POST
 * /api/library-tree/clear-details` and redraws the tree from the answer, with
 * _Details cleared for “Heat”._; a Delete confirmed, since the refactor (issue
 * #804), posts a one-title Pick to `POST /api/library-tree/delete` and redraws
 * the tree from the answer, with _“Heat” was deleted._ (log 85 Q21: the tree
 * sends one title through the Pick's routes too). A refusal leaves the dialog
 * open and the row as it was.
 *
 * The wire is a stubbed `fetch` answering by URL and method.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

const HEAT = makeLibraryMovie({
  id: 'm1',
  title: 'Heat',
  year: 1995,
  details: 'matched',
  libraryFolderId: 'f1',
  folderName: 'heat-1995',
  path: 'C:\\FamilyFlix\\media\\heat-1995',
});

const COCO = makeLibraryMovie({
  id: 'm2',
  title: 'Coco',
  details: 'none',
  libraryFolderId: 'f1',
});

const BLUEY = makeLibrarySeries({
  id: 's1',
  title: 'Bluey',
  details: 'own',
  libraryFolderId: 'f2',
  path: 'C:\\FamilyFlix\\media\\bluey-2018',
});

const FOLDERS: LibraryTreeRead['folders'] = [
  { id: 'f1', path: MOVIES, reachable: true, scanned: true },
  { id: 'f2', path: SERIES, reachable: true, scanned: true },
];

const LIBRARY: LibraryTreeRead = {
  folders: FOLDERS,
  titles: [BLUEY, COCO, HEAT],
};

/** The tree a delete of Heat answers: Heat gone, Amelie added meanwhile. */
const DELETED: LibraryTreeRead = {
  folders: FOLDERS,
  titles: [
    makeLibraryMovie({ id: 'm3', title: 'Amelie', libraryFolderId: 'f1' }),
    BLUEY,
    COCO,
  ],
};

/** The tree the clear answers: Heat's details gone. */
const CLEARED: LibraryTreeRead = {
  folders: FOLDERS,
  titles: [BLUEY, COCO, { ...HEAT, year: null, details: 'none' }],
};

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

const method = (init?: RequestInit) => (init?.method ?? 'GET').toUpperCase();

/** The read answered with LIBRARY, every write by `answer`. */
function serve(
  answer: () => Promise<Response> = () => Promise.resolve(okResponse(CLEARED))
) {
  fetchMock.mockImplementation((input, init) =>
    String(input) === '/api/library-tree' && method(init) === 'GET'
      ? Promise.resolve(okResponse(LIBRARY))
      : answer()
  );
}

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>();
  vi.stubGlobal('fetch', fetchMock);
  serve();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const onEdit = vi.fn<(title: LibraryTitle) => void>();
const onFetchDetails = vi.fn<(title: LibraryTitle) => void>();
const onOpenFolders = vi.fn<() => void>();

beforeEach(() => {
  onEdit.mockReset();
  onFetchDetails.mockReset();
  onOpenFolders.mockReset();
});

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
          <SnackbarProvider>
            <Routes>
              <Route
                path="/settings/library"
                element={
                  <LibraryTree
                    mode="manage"
                    onEdit={onEdit}
                    onFetchDetails={onFetchDetails}
                    onOpenFolders={onOpenFolders}
                  />
                }
              />
            </Routes>
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const loaded = () =>
  waitFor(() => expect(screen.queryByText(MOVIES)).not.toBeNull());

async function openMovies() {
  fireEvent.click(screen.getByText(MOVIES));
  await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());
}

async function openSeries() {
  fireEvent.click(screen.getByText(SERIES));
  await waitFor(() => expect(screen.queryByText('Bluey')).not.toBeNull());
}

/** The Title folder row whose words hold `title`. */
const titleRow = (title: string): HTMLElement | undefined =>
  screen
    .queryAllByRole('treeitem')
    .find(
      (item) =>
        item.getAttribute('aria-level') === '2' &&
        item.textContent?.includes(title) === true
    );

const moreFor = (title: string) =>
  screen.getByRole('button', { name: `More actions for “${title}”` });

function openMenuOf(title: string) {
  const more = moreFor(title);
  more.focus();
  fireEvent.click(more);
}

const item = (name: string) => screen.getByRole('menuitem', { name });

/** A menu item's hint: its accessible description. */
function hintOf(element: HTMLElement): string | null {
  const id = element.getAttribute('aria-describedby');
  return id === null
    ? null
    : (document.getElementById(id)?.textContent ?? null);
}

/** Every write: anything but the tree's read. */
const writes = () =>
  fetchMock.mock.calls.filter(
    ([input, init]) =>
      !(String(input) === '/api/library-tree' && method(init) === 'GET')
  );

const clearDialog = () =>
  screen.queryByRole('dialog', { name: 'Clear details?' });

const deleteDialog = (title = 'Heat') =>
  screen.queryByRole('dialog', { name: `Delete “${title}”?` });

/** A write answered only when the test says so. */
function heldWrite() {
  let settle: (response: Response) => void = () => undefined;
  const pending = new Promise<Response>((resolve) => {
    settle = resolve;
  });
  return { pending, settle: (response: Response) => settle(response) };
}

describe('LibraryTree — the ⋯ menu', () => {
  it('draws one ⋯ per Title folder drawn', async () => {
    renderTree();
    await loaded();
    await openMovies();

    expect(
      screen
        .getAllByRole('button', { name: /^More actions for/ })
        .map((button) => button.getAttribute('aria-label'))
    ).toEqual(['More actions for “Coco”', 'More actions for “Heat”']);
  });

  it('draws no menu on a Library folder row, open or closed', async () => {
    renderTree();
    await loaded();
    expect(screen.queryAllByRole('button', { name: /^More actions/ })).toEqual(
      []
    );

    await openMovies();

    expect(
      screen.queryByRole('button', { name: `More actions for ${MOVIES}` })
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: `More actions for “${MOVIES}”` })
    ).toBeNull();
  });

  it('holds Edit details, Fetch details, Clear details and Delete…, in that order', async () => {
    renderTree();
    await loaded();
    await openMovies();

    openMenuOf('Heat');

    expect(
      screen
        .getAllByRole('menuitem')
        .map((entry) => entry.getAttribute('aria-labelledby'))
        .map((id) => (id === null ? null : document.getElementById(id)))
        .map((label) => label?.textContent)
    ).toEqual(['Edit details', 'Fetch details', 'Clear details', 'Delete…']);
  });

  it('gives each item its hint', async () => {
    renderTree();
    await loaded();
    await openMovies();

    openMenuOf('Heat');

    expect(hintOf(item('Edit details'))).toBe(
      'Change the title, year and poster by hand'
    );
    expect(hintOf(item('Fetch details'))).toBe(
      'Get details and artwork from TMDB again'
    );
    expect(hintOf(item('Clear details'))).toBe(
      'Back to its title, files and watch history'
    );
    expect(hintOf(item('Delete…'))).toBe('Take it out of FamilyFlix');
  });

  it('offers Clear details on a title with details', async () => {
    renderTree();
    await loaded();
    await openMovies();

    openMenuOf('Heat');

    expect(item('Clear details').getAttribute('aria-disabled')).toBeNull();
  });

  it('disables Clear details on a title with No details', async () => {
    renderTree();
    await loaded();
    await openMovies();

    openMenuOf('Coco');

    expect(item('Clear details').getAttribute('aria-disabled')).toBe('true');
  });

  it('draws a series’ ⋯ the same way', async () => {
    renderTree();
    await loaded();
    await openSeries();

    openMenuOf('Bluey');

    expect(screen.getAllByRole('menuitem')).toHaveLength(4);
  });
});

describe('LibraryTree — the toolbar’s Library folders link', () => {
  it('reaches onOpenFolders on a press', async () => {
    renderTree();
    await loaded();

    fireEvent.click(screen.getByRole('button', { name: 'Library folders' }));

    expect(onOpenFolders).toHaveBeenCalledTimes(1);
  });
});

describe('LibraryTree — Edit details and Fetch details', () => {
  it('hands Edit details’ title to onEdit', async () => {
    renderTree();
    await loaded();
    await openMovies();
    openMenuOf('Heat');

    fireEvent.click(item('Edit details'));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit.mock.calls[0]?.[0]).toMatchObject({
      kind: 'movie',
      id: 'm1',
    });
    expect(onFetchDetails).not.toHaveBeenCalled();
  });

  it('hands Fetch details’ title to onFetchDetails', async () => {
    renderTree();
    await loaded();
    await openSeries();
    openMenuOf('Bluey');

    fireEvent.click(item('Fetch details'));

    expect(onFetchDetails).toHaveBeenCalledTimes(1);
    expect(onFetchDetails.mock.calls[0]?.[0]).toMatchObject({
      kind: 'series',
      id: 's1',
    });
    expect(onEdit).not.toHaveBeenCalled();
  });
});

describe('LibraryTree — one title’s Clear dialog, as today’s', () => {
  async function openClear() {
    renderTree();
    await loaded();
    await openMovies();
    openMenuOf('Heat');
    fireEvent.click(item('Clear details'));
  }

  const confirmClear = () =>
    fireEvent.click(
      within(clearDialog() as HTMLElement).getByRole('button', {
        name: /^Clear/,
      })
    );

  it('opens Clear details? over the title, its path and today’s words in it', async () => {
    await openClear();

    const dialog = clearDialog() as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(within(dialog).getByText(HEAT.path)).toBeDefined();
    expect(
      within(dialog).getByText(
        'The movie stays in your library under its title, with no details, until you edit it or fetch its details.'
      )
    ).toBeDefined();
    for (const line of [
      'Year, synopsis, credits and genres',
      'Poster, backdrop and artwork',
      'Its TMDB match and score',
      'Its title and files',
      'Watch history, rating and heart',
    ]) {
      expect(within(dialog).getByText(line)).toBeDefined();
    }
  });

  it('sends nothing and closes on Cancel', async () => {
    await openClear();

    fireEvent.click(
      within(clearDialog() as HTMLElement).getByRole('button', {
        name: 'Cancel',
      })
    );

    expect(clearDialog()).toBeNull();
    expect(writes()).toEqual([]);
  });

  it('posts a one-title Pick to /api/library-tree/clear-details', async () => {
    await openClear();

    confirmClear();

    await waitFor(() => expect(writes()).toHaveLength(1));
    const [input, init] = writes()[0]!;
    expect(String(input)).toBe('/api/library-tree/clear-details');
    expect(method(init)).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      movieIds: ['m1'],
      seriesIds: [],
    });
  });

  it('posts a series under seriesIds', async () => {
    renderTree();
    await loaded();
    await openSeries();
    openMenuOf('Bluey');
    fireEvent.click(item('Clear details'));

    confirmClear();

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(JSON.parse(String(writes()[0]?.[1]?.body))).toEqual({
      movieIds: [],
      seriesIds: ['s1'],
    });
  });

  it('locks at once and takes no second press while the clear runs', async () => {
    const held = heldWrite();
    serve(() => held.pending);
    await openClear();

    confirmClear();

    const button = within(clearDialog() as HTMLElement).getByRole('button', {
      name: 'Clear details',
    });
    expect(button.getAttribute('aria-busy')).toBe('true');
    confirmClear();
    expect(writes()).toHaveLength(1);
    held.settle(okResponse(CLEARED));
    await waitFor(() => expect(clearDialog()).toBeNull());
  });

  it('closes, and redraws the title from the answered tree', async () => {
    await openClear();
    expect(
      within(titleRow('Heat') as HTMLElement).getByText('Details from TMDB')
    ).toBeDefined();

    confirmClear();

    await waitFor(() => expect(clearDialog()).toBeNull());
    expect(
      within(titleRow('Heat') as HTMLElement).getByText('No details')
    ).toBeDefined();
  });

  it('shows the success notice, naming the title', async () => {
    await openClear();

    confirmClear();

    expect(
      await screen.findByText('Details cleared for “Heat”.')
    ).toBeDefined();
  });

  it('disables the cleared title’s Clear details after the redraw', async () => {
    await openClear();
    confirmClear();
    await waitFor(() => expect(clearDialog()).toBeNull());

    openMenuOf('Heat');

    expect(item('Clear details').getAttribute('aria-disabled')).toBe('true');
  });

  it('leaves the title as it was, the dialog open, and no notice, on a refused clear', async () => {
    serve(() => Promise.resolve(serverErrorResponse()));
    await openClear();

    confirmClear();

    await waitFor(() => expect(writes()).toHaveLength(1));
    await waitFor(() =>
      expect(
        within(clearDialog() as HTMLElement)
          .getByRole('button', { name: 'Clear details' })
          .getAttribute('aria-busy')
      ).not.toBe('true')
    );
    expect(
      within(titleRow('Heat') as HTMLElement).getByText('Details from TMDB')
    ).toBeDefined();
    expect(screen.queryByText('Details cleared for “Heat”.')).toBeNull();
  });
});

describe('LibraryTree — one title’s Delete dialog, as today’s', () => {
  async function openDelete(title = 'Heat') {
    renderTree();
    await loaded();
    if (title === 'Bluey') await openSeries();
    else await openMovies();
    openMenuOf(title);
    fireEvent.click(item('Delete…'));
  }

  const confirmDelete = (title = 'Heat') =>
    fireEvent.click(
      within(deleteDialog(title) as HTMLElement).getByRole('button', {
        name: /^Delet/,
      })
    );

  it('opens Delete “Heat”? over the title, its path and today’s words in it', async () => {
    serve(() => Promise.resolve(okResponse(DELETED)));
    await openDelete();

    const dialog = deleteDialog() as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(within(dialog).getByText(HEAT.path)).toBeDefined();
    expect(
      within(dialog).getByText(
        'This takes the movie out of FamilyFlix. It can’t be undone from here.'
      )
    ).toBeDefined();
    for (const line of [
      'Its details, poster and artwork',
      'Its watch history, rating and heart',
      'FamilyFlix’s copy of its video and subtitles',
      'Nothing',
    ]) {
      expect(within(dialog).getByText(line)).toBeDefined();
    }
    expect(
      within(dialog).getByRole('button', { name: 'Delete movie' })
    ).toBeDefined();
  });

  it('sends nothing and closes on Cancel', async () => {
    await openDelete();

    fireEvent.click(
      within(deleteDialog() as HTMLElement).getByRole('button', {
        name: 'Cancel',
      })
    );

    expect(deleteDialog()).toBeNull();
    expect(writes()).toEqual([]);
  });

  it('posts a one-title Pick to /api/library-tree/delete', async () => {
    serve(() => Promise.resolve(okResponse(DELETED)));
    await openDelete();

    confirmDelete();

    await waitFor(() => expect(writes()).toHaveLength(1));
    const [input, init] = writes()[0]!;
    expect(String(input)).toBe('/api/library-tree/delete');
    expect(method(init)).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      movieIds: ['m1'],
      seriesIds: [],
    });
  });

  it('posts a series under seriesIds', async () => {
    serve(() => Promise.resolve(okResponse(DELETED)));
    await openDelete('Bluey');

    confirmDelete('Bluey');

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(String(writes()[0]?.[0])).toBe('/api/library-tree/delete');
    expect(JSON.parse(String(writes()[0]?.[1]?.body))).toEqual({
      movieIds: [],
      seriesIds: ['s1'],
    });
  });

  it('closes, and redraws the tree from the answer', async () => {
    serve(() => Promise.resolve(okResponse(DELETED)));
    await openDelete();

    confirmDelete();

    await waitFor(() => expect(deleteDialog()).toBeNull());
    await waitFor(() => expect(titleRow('Heat')).toBeUndefined());
    expect(titleRow('Amelie')).toBeDefined();
    expect(titleRow('Coco')).toBeDefined();
  });

  it('shows the success notice, naming the title', async () => {
    serve(() => Promise.resolve(okResponse(DELETED)));
    await openDelete();

    confirmDelete();

    expect(await screen.findByText('“Heat” was deleted.')).toBeDefined();
  });

  it('leaves the title, with the failure line and no notice, on a failed delete', async () => {
    serve(() => Promise.resolve(serverErrorResponse()));
    await openDelete();

    confirmDelete();

    await waitFor(() =>
      expect(
        within(deleteDialog() as HTMLElement).getByText(
          'Couldn’t delete “Heat”. Try again.'
        )
      ).toBeDefined()
    );
    expect(titleRow('Heat')).toBeDefined();
    expect(screen.queryByText('“Heat” was deleted.')).toBeNull();
  });
});
