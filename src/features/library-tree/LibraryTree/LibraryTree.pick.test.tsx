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
import type { LibraryTree as LibraryTreeRead, TitlePick } from '@/types';
import { theme } from '@/styles/theme';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 85 — Library tree, Phase 8: "Sync a Pick" (issue #801).
 *
 * `<LibraryTree mode="pick">`: a `Checkbox` on every Library folder and
 * Title folder row drawn from arrival, no _Select_ to press. **The host
 * holds the Pick**: the tree draws the ticks of the `pick` it is handed, and
 * a tick, a folder's tick or the bar's _Clear selection_ hands the Pick it
 * would make to `onPick`, ticking nothing of itself. Once one title is
 * picked the bar counts the Pick and offers only _Clear selection_.
 *
 * The wire is a stubbed `fetch` answering `GET /api/library-tree`.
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
    makeLibraryMovie({ id: 'm3', title: 'Heathers', libraryFolderId: 'f1' }),
  ],
};

const NONE: TitlePick = { movieIds: [], seriesIds: [] };

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>(() => Promise.resolve(okResponse(LIBRARY)));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The tree in `pick` mode over the Pick a host hands it. */
function renderPick(pick: TitlePick = NONE) {
  const onPick = vi.fn<(pick: TitlePick) => void>();
  render(
    <MemoryRouter initialEntries={['/enrich']}>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <SnackbarProvider>
            <Routes>
              <Route
                path="/enrich"
                element={
                  <LibraryTree mode="pick" pick={pick} onPick={onPick} />
                }
              />
            </Routes>
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
  return onPick;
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

const tick = (name: string) => screen.getByRole('checkbox', { name });

const titleTick = (title: string) => tick(`Pick “${title}”`);

const checked = (element: HTMLElement) => element.getAttribute('aria-checked');

const MOVIES_TICK = 'Pick all 3 titles in D:\\Movies';

const bar = () => screen.queryByRole('region', { name: 'Selection' });

/** A Pick as `onPick` was last handed it, each list in id order. */
function lastPick(onPick: ReturnType<typeof renderPick>): TitlePick {
  const calls = onPick.mock.calls;
  if (calls.length === 0) throw new Error('onPick was never called');
  const [pick] = calls[calls.length - 1];
  return {
    movieIds: [...pick.movieIds].sort(),
    seriesIds: [...pick.seriesIds].sort(),
  };
}

describe('LibraryTree — pick: the ticks from arrival', () => {
  it('puts a tick on each Library folder with nothing to press first', async () => {
    renderPick();
    await loaded();

    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(tick(MOVIES_TICK)).toBeDefined();
  });

  it('puts a tick on every Title folder of an open folder', async () => {
    renderPick();
    await loaded();
    await openMovies();

    for (const title of ['Coco', 'Heat', 'Heathers']) {
      expect(titleTick(title)).toBeDefined();
    }
    expect(screen.getAllByRole('checkbox')).toHaveLength(5);
  });
});

describe('LibraryTree — pick: the ticks reach onPick', () => {
  it('hands onPick the film a title’s tick picks', async () => {
    const onPick = renderPick();
    await loaded();
    await openMovies();

    fireEvent.click(titleTick('Heat'));

    expect(lastPick(onPick)).toEqual({ movieIds: ['m1'], seriesIds: [] });
  });

  it('hands onPick a series by its own id', async () => {
    const onPick = renderPick();
    await loaded();
    await openSeries();

    fireEvent.click(titleTick('Bluey'));

    expect(lastPick(onPick)).toEqual({ movieIds: [], seriesIds: ['s1'] });
  });

  it('hands onPick every title of a folder on its tick', async () => {
    const onPick = renderPick();
    await loaded();

    fireEvent.click(tick(MOVIES_TICK));

    expect(lastPick(onPick)).toEqual({
      movieIds: ['m1', 'm2', 'm3'],
      seriesIds: [],
    });
  });

  it('adds a tick to the Pick the host holds', async () => {
    const onPick = renderPick({ movieIds: ['m1'], seriesIds: ['s1'] });
    await loaded();
    await openMovies();

    fireEvent.click(titleTick('Coco'));

    expect(lastPick(onPick)).toEqual({
      movieIds: ['m1', 'm2'],
      seriesIds: ['s1'],
    });
  });

  it('lets a held title go on its tick', async () => {
    const onPick = renderPick({ movieIds: ['m1', 'm3'], seriesIds: [] });
    await loaded();
    await openMovies();

    fireEvent.click(titleTick('Heat'));

    expect(lastPick(onPick)).toEqual({ movieIds: ['m3'], seriesIds: [] });
  });
});

describe('LibraryTree — pick: the host holds the Pick', () => {
  it('draws the ticks of the Pick it is handed', async () => {
    renderPick({ movieIds: ['m1', 'm3'], seriesIds: ['s1'] });
    await loaded();
    await openMovies();
    await openSeries();

    expect(checked(titleTick('Heat'))).toBe('true');
    expect(checked(titleTick('Heathers'))).toBe('true');
    expect(checked(titleTick('Coco'))).toBe('false');
    expect(checked(titleTick('Bluey'))).toBe('true');
    expect(checked(tick(MOVIES_TICK))).toBe('mixed');
  });

  it('ticks nothing of itself while the host holds the Pick as it was', async () => {
    renderPick();
    await loaded();
    await openMovies();

    fireEvent.click(titleTick('Heat'));

    expect(checked(titleTick('Heat'))).toBe('false');
  });
});

describe('LibraryTree — pick: the bar', () => {
  it('counts the Pick and offers only Clear selection', async () => {
    renderPick({ movieIds: ['m1'], seriesIds: ['s1'] });
    await loaded();

    const region = bar() as HTMLElement;
    expect(region).not.toBeNull();
    expect(within(region).getByText('2 titles picked')).toBeDefined();
    expect(
      within(region).getByRole('button', { name: 'Clear selection' })
    ).toBeDefined();
    expect(within(region).getAllByRole('button')).toHaveLength(1);
  });

  it('hands onPick an empty Pick on Clear selection', async () => {
    const onPick = renderPick({ movieIds: ['m1'], seriesIds: ['s1'] });
    await loaded();

    fireEvent.click(
      within(bar() as HTMLElement).getByRole('button', {
        name: 'Clear selection',
      })
    );

    expect(lastPick(onPick)).toEqual(NONE);
  });
});
