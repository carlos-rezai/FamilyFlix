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
import type { LibraryTree as LibraryTreeRead, TitleFiles } from '@/types';
import { theme } from '@/styles/theme';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 85 — Library tree, Phase 6: "Select and the Bulk bar" (issue #799).
 *
 * `<LibraryTree mode="manage">`'s toolbar toggle **Select** (`aria-pressed`)
 * puts a `Checkbox` on every Library folder and Title folder row drawn,
 * never a Season folder or a file, and reads _Done_; _Done_ drops the
 * **Pick**. A title's tick picks it; a folder's tick picks its titles that
 * match the filter, tri-state over them.
 *
 * Once one title is picked the **Bulk bar** (the region _Selection_) is
 * drawn under the tree: _2 titles picked_, _1 movie · 1 series_, _Clear
 * selection_, _Sync with TMDB_, _Clear details_ (disabled when every pick
 * has _No details_) and _Delete…_. Its _Clear details_ opens _Clear details
 * of 2 titles?_, posting the Pick to `POST /api/library-tree/clear-details`;
 * its _Delete…_ opens _Delete 2 titles?_, posting the Pick to
 * `POST /api/library-tree/delete`. Each is **Locked** from the press, its
 * loader drawn once **Shown**; a write that lands closes its dialog, redraws
 * the tree from the answer and shows its `success` notice.
 *
 * The wire is a stubbed `fetch` answering by URL and method.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

const COCO = makeLibraryMovie({
  id: 'm2',
  title: 'Coco',
  details: 'none',
  libraryFolderId: 'f1',
});

const HEAT = makeLibraryMovie({
  id: 'm1',
  title: 'Heat',
  details: 'synced',
  libraryFolderId: 'f1',
});

const HEATHERS = makeLibraryMovie({
  id: 'm3',
  title: 'Heathers',
  details: 'own',
  linkedFiles: 'folder',
  libraryFolderId: 'f1',
  path: 'D:\\Movies\\Heathers (1989)',
});

const BLUEY = makeLibrarySeries({
  id: 's1',
  title: 'Bluey',
  details: 'own',
  libraryFolderId: 'f2',
});

const FOLDERS: LibraryTreeRead['folders'] = [
  { id: 'f1', path: MOVIES, reachable: true, scanned: true },
  { id: 'f2', path: SERIES, reachable: true, scanned: true },
];

const LIBRARY: LibraryTreeRead = {
  folders: FOLDERS,
  titles: [BLUEY, COCO, HEAT, HEATHERS],
};

/** What the bulk Clear of Heat and Heathers answers. */
const CLEARED: LibraryTreeRead = {
  folders: FOLDERS,
  titles: [
    BLUEY,
    COCO,
    { ...HEAT, details: 'none' },
    { ...HEATHERS, details: 'none' },
  ],
};

/** What the bulk Delete of Heat and Heathers answers. */
const DELETED: LibraryTreeRead = {
  folders: FOLDERS,
  titles: [BLUEY, COCO],
};

const BLUEY_FILES: TitleFiles = {
  files: [{ name: 'poster.jpg', kind: 'image' }],
  seasons: [
    {
      number: 1,
      folder: 'Season 01',
      files: [{ name: 'Bluey - S01E01.mkv', kind: 'video' }],
    },
  ],
};

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

const method = (init?: RequestInit) => (init?.method ?? 'GET').toUpperCase();

/** A write answered only when the test says so. */
function heldWrite() {
  let settle: (response: Response) => void = () => undefined;
  const pending = new Promise<Response>((resolve) => {
    settle = resolve;
  });
  return { pending, settle: (response: Response) => settle(response) };
}

/** The reads answered from the fixture, every write by `answer`. */
function serve(answer: () => Promise<Response>) {
  fetchMock.mockImplementation((input, init) => {
    const url = String(input);
    if (method(init) === 'GET' && url === '/api/library-tree') {
      return Promise.resolve(okResponse(LIBRARY));
    }
    if (method(init) === 'GET' && url === '/api/library-tree/series/s1') {
      return Promise.resolve(okResponse(BLUEY_FILES));
    }
    return answer();
  });
}

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>();
  vi.stubGlobal('fetch', fetchMock);
  serve(() => Promise.resolve(okResponse(DELETED)));
});

afterEach(() => {
  vi.unstubAllGlobals();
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
                element={<LibraryTree mode="manage" />}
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

const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

const tree = () => screen.getByRole('tree');

const tick = (name: string) => screen.getByRole('checkbox', { name });

const titleTick = (title: string) => tick(`Pick “${title}”`);

const checked = (element: HTMLElement) => element.getAttribute('aria-checked');

const MOVIES_TICK = 'Pick all 3 titles in D:\\Movies';

const bar = () => screen.queryByRole('region', { name: 'Selection' });

/** Every write: anything but the tree's reads. */
const writes = () =>
  fetchMock.mock.calls.filter(([, init]) => method(init) !== 'GET');

/** Loaded, Select on, Movies and Series open. */
async function selecting() {
  renderTree();
  await loaded();
  press('Select');
  await openMovies();
  await openSeries();
}

/** Heat and Heathers picked, under Select. */
async function pickedHeats() {
  await selecting();
  fireEvent.click(titleTick('Heat'));
  fireEvent.click(titleTick('Heathers'));
  await waitFor(() => expect(bar()).not.toBeNull());
}

const barButton = (name: string) =>
  within(bar() as HTMLElement).getByRole('button', { name });

describe('LibraryTree — Select and Done', () => {
  it('draws no tick before Select', async () => {
    renderTree();
    await loaded();
    await openMovies();

    expect(screen.queryAllByRole('checkbox')).toEqual([]);
    expect(
      screen
        .getByRole('button', { name: 'Select' })
        .getAttribute('aria-pressed')
    ).toBe('false');
  });

  it('reads Done, pressed, once Select is on', async () => {
    renderTree();
    await loaded();

    press('Select');

    expect(
      screen.getByRole('button', { name: 'Done' }).getAttribute('aria-pressed')
    ).toBe('true');
    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull();
  });

  it('puts a tick on every Library folder and Title folder row drawn', async () => {
    await selecting();

    expect(tick(MOVIES_TICK)).toBeDefined();
    for (const title of ['Coco', 'Heat', 'Heathers', 'Bluey']) {
      expect(titleTick(title)).toBeDefined();
    }
    expect(screen.getAllByRole('checkbox')).toHaveLength(6);
  });

  it('never puts a tick on a Season folder or a file row', async () => {
    await selecting();
    fireEvent.click(screen.getByText('Bluey'));
    await waitFor(() => expect(screen.queryByText('Season 01')).not.toBeNull());
    fireEvent.click(screen.getByText('Season 01'));
    await waitFor(() =>
      expect(screen.queryByText('Bluey - S01E01.mkv')).not.toBeNull()
    );

    const levels = screen
      .getAllByRole('checkbox')
      .map((box) =>
        box.closest('[role="treeitem"]')?.getAttribute('aria-level')
      );
    expect(new Set(levels)).toEqual(new Set(['1', '2']));
  });

  it('starts every tick unticked', async () => {
    await selecting();

    for (const box of screen.getAllByRole('checkbox')) {
      expect(checked(box)).toBe('false');
    }
  });

  it('drops the picks on Done', async () => {
    await selecting();
    fireEvent.click(titleTick('Heat'));
    await waitFor(() => expect(bar()).not.toBeNull());

    press('Done');
    expect(screen.queryAllByRole('checkbox')).toEqual([]);
    expect(bar()).toBeNull();
    press('Select');

    expect(checked(titleTick('Heat'))).toBe('false');
    expect(bar()).toBeNull();
  });
});

describe('LibraryTree — the ticks', () => {
  it('picks a title on its tick, its folder’s tick mixed', async () => {
    await selecting();

    fireEvent.click(titleTick('Heat'));

    expect(checked(titleTick('Heat'))).toBe('true');
    expect(checked(titleTick('Coco'))).toBe('false');
    expect(checked(tick(MOVIES_TICK))).toBe('mixed');
  });

  it('lets a picked title go on a second press', async () => {
    await selecting();
    fireEvent.click(titleTick('Heat'));

    fireEvent.click(titleTick('Heat'));

    expect(checked(titleTick('Heat'))).toBe('false');
    expect(checked(tick(MOVIES_TICK))).toBe('false');
  });

  it('picks every title of a folder on its tick', async () => {
    await selecting();

    fireEvent.click(tick(MOVIES_TICK));

    expect(checked(tick(MOVIES_TICK))).toBe('true');
    for (const title of ['Coco', 'Heat', 'Heathers']) {
      expect(checked(titleTick(title))).toBe('true');
    }
    expect(checked(titleTick('Bluey'))).toBe('false');
  });

  it('picks only a folder’s titles that match the search', async () => {
    await selecting();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search titles' }), {
      target: { value: 'heat' },
    });
    await waitFor(() => expect(screen.queryByText('Coco')).toBeNull());

    fireEvent.click(tick('Pick all 2 titles in D:\\Movies'));

    await waitFor(() => expect(bar()).not.toBeNull());
    expect(
      within(bar() as HTMLElement).getByText('2 titles picked')
    ).toBeDefined();
    expect(checked(titleTick('Heat'))).toBe('true');
    expect(checked(titleTick('Heathers'))).toBe('true');
  });
});

describe('LibraryTree — the Bulk bar', () => {
  it('is not drawn under Select until a title is picked', async () => {
    await selecting();

    expect(bar()).toBeNull();
  });

  it('counts the picks and their kinds', async () => {
    await selecting();

    fireEvent.click(titleTick('Heat'));
    fireEvent.click(titleTick('Bluey'));

    const region = bar() as HTMLElement;
    expect(within(region).getByText('2 titles picked')).toBeDefined();
    expect(within(region).getByText('1 movie · 1 series')).toBeDefined();
  });

  it('holds Clear selection, Sync with TMDB, Clear details and Delete…', async () => {
    await pickedHeats();

    for (const name of [
      'Clear selection',
      'Sync with TMDB',
      'Clear details',
      'Delete…',
    ]) {
      expect(barButton(name)).toBeDefined();
    }
  });

  it('drops the picks on Clear selection, Select staying on', async () => {
    await pickedHeats();

    fireEvent.click(barButton('Clear selection'));

    expect(bar()).toBeNull();
    expect(checked(titleTick('Heat'))).toBe('false');
    expect(screen.getByRole('button', { name: 'Done' })).toBeDefined();
  });

  it('disables Clear details when every picked title has No details', async () => {
    await selecting();

    fireEvent.click(titleTick('Coco'));

    expect(barButton('Clear details')).toHaveProperty('disabled', true);
  });

  it('offers Clear details when a picked title has details', async () => {
    await selecting();

    fireEvent.click(titleTick('Coco'));
    fireEvent.click(titleTick('Heat'));

    expect(barButton('Clear details')).toHaveProperty('disabled', false);
  });
});

describe('LibraryTree — the bulk Clear dialog', () => {
  const clearDialog = () =>
    screen.queryByRole('dialog', { name: 'Clear details of 2 titles?' });

  const confirmClear = () =>
    fireEvent.click(
      within(clearDialog() as HTMLElement).getByRole('button', {
        name: /^Clear/,
      })
    );

  async function openClear() {
    await pickedHeats();
    fireEvent.click(barButton('Clear details'));
  }

  it('opens Clear details of 2 titles? with its plural words', async () => {
    await openClear();

    const dialog = clearDialog() as HTMLElement;
    expect(dialog).not.toBeNull();
    for (const line of [
      'They stay in your library under their titles, with no details, until you edit them or sync them with TMDB.',
      'Their titles and files',
      'Watch history, rating and heart',
    ]) {
      expect(within(dialog).getByText(line)).toBeDefined();
    }
  });

  it('posts the Pick to /api/library-tree/clear-details', async () => {
    serve(() => Promise.resolve(okResponse(CLEARED)));
    await openClear();

    confirmClear();

    await waitFor(() => expect(writes()).toHaveLength(1));
    const [input, init] = writes()[0]!;
    expect(String(input)).toBe('/api/library-tree/clear-details');
    expect(method(init)).toBe('POST');
    const body = JSON.parse(String(init?.body)) as {
      movieIds: string[];
      seriesIds: string[];
    };
    expect([...body.movieIds].sort()).toEqual(['m1', 'm3']);
    expect(body.seriesIds).toEqual([]);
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

  it('closes, redraws from the answer and shows Details cleared for 2 titles.', async () => {
    serve(() => Promise.resolve(okResponse(CLEARED)));
    await openClear();

    confirmClear();

    expect(
      await screen.findByText('Details cleared for 2 titles.')
    ).toBeDefined();
    expect(clearDialog()).toBeNull();
    await waitFor(() =>
      expect(barButton('Clear details')).toHaveProperty('disabled', true)
    );
  });
});

describe('LibraryTree — the bulk Delete dialog', () => {
  const deleteDialog = () =>
    screen.queryByRole('dialog', { name: 'Delete 2 titles?' });

  const confirmDelete = () =>
    fireEvent.click(
      within(deleteDialog() as HTMLElement).getByRole('button', {
        name: /^Delet/,
      })
    );

  async function openDelete() {
    await pickedHeats();
    fireEvent.click(barButton('Delete…'));
  }

  it('opens Delete 2 titles? with what goes and what stays, by count', async () => {
    await openDelete();

    const dialog = deleteDialog() as HTMLElement;
    expect(dialog).not.toBeNull();
    for (const line of [
      'This takes them out of FamilyFlix. It can’t be undone from here.',
      'Their details, poster and artwork',
      'Their watch history, rating and heart',
      'FamilyFlix’s copies of 1 title',
      'The files of 1 linked title, where they lie',
      'Everything else in your Library folders',
    ]) {
      expect(within(dialog).getByText(line)).toBeDefined();
    }
    expect(
      within(dialog).getByRole('button', { name: 'Delete 2 titles' })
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

  it('posts the Pick to /api/library-tree/delete', async () => {
    await openDelete();

    confirmDelete();

    await waitFor(() => expect(writes()).toHaveLength(1));
    const [input, init] = writes()[0]!;
    expect(String(input)).toBe('/api/library-tree/delete');
    expect(method(init)).toBe('POST');
    const body = JSON.parse(String(init?.body)) as {
      movieIds: string[];
      seriesIds: string[];
    };
    expect([...body.movieIds].sort()).toEqual(['m1', 'm3']);
    expect(body.seriesIds).toEqual([]);
  });

  it('locks at once, then draws the loader Deleting 2 titles once shown', async () => {
    const held = heldWrite();
    serve(() => held.pending);
    await openDelete();

    confirmDelete();

    expect(
      await screen.findByRole('status', { name: 'Deleting 2 titles' })
    ).toBeDefined();
    expect(writes()).toHaveLength(1);
    held.settle(okResponse(DELETED));
    await waitFor(() => expect(deleteDialog()).toBeNull());
  });

  it('closes, takes the titles off from the answer and shows 2 titles were deleted.', async () => {
    await openDelete();

    confirmDelete();

    expect(await screen.findByText('2 titles were deleted.')).toBeDefined();
    expect(deleteDialog()).toBeNull();
    expect(within(tree()).queryByText('Heat')).toBeNull();
    expect(within(tree()).queryByText('Heathers')).toBeNull();
    expect(within(tree()).getByText('Coco')).toBeDefined();
  });

  it('drops the deleted titles from the Pick, the bar gone', async () => {
    await openDelete();

    confirmDelete();

    await screen.findByText('2 titles were deleted.');
    expect(bar()).toBeNull();
  });
});

describe('LibraryTree — Select keeps one Tab stop', () => {
  it('leaves every tick out of the Tab order but the focused row’s', async () => {
    await selecting();

    const rowsTabbable = new Set(
      Array.from(tree().querySelectorAll<HTMLElement>('button, [tabindex]'))
        .filter((element) => element.tabIndex >= 0)
        .map((element) => element.closest('[role="treeitem"]'))
    );

    expect(rowsTabbable.size).toBe(1);
  });
});
