import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlaylistPage from './PlaylistPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { theme } from '@/styles/theme';
import { fakePlaylistsApi } from '@/test-support/fakePlaylistsApi/fakePlaylistsApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import { makeSeries } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { withLibraryTree } from '@/test-support/withLibraryTree/withLibraryTree';
import type { LibraryTree, PlaylistItemRef } from '@/types';
import { gutterAround } from '@/test-support/scrollerAround/scrollerAround';

/**
 * 89, Playlists, Phase 11 (issue #851): the **Add titles dialog**'s _Folders_:
 * the **Library tree** in its `playlist` mode, whose **Pick** _Add N titles_
 * adds in one save, A to Z after what is there, with one **Undo notice**. The
 * tree's own rules are `LibraryTree.playlist.test.tsx`'s.
 */

const movie = (movieId: string): PlaylistItemRef => ({
  kind: 'movie',
  movieId,
});
const series = (seriesId: string): PlaylistItemRef => ({
  kind: 'series',
  seriesId,
});
const HEAT = movie('heat');
const JAWS = movie('jaws');
const RONIN = movie('ronin');
const HARBOR = series('harbor');
const SEASON_2: PlaylistItemRef = {
  kind: 'season',
  seriesId: 'harbor',
  season: 2,
};
/** A season with no episodes left: stored, and never drawn. */
const HIDDEN: PlaylistItemRef = {
  kind: 'season',
  seriesId: 'harbor',
  season: 9,
};

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

const FILMS = [
  ['amelie', 'amelie'],
  ['coco', 'Coco'],
  ['dune', 'Dune'],
  ['evita', 'Evita'],
  ['fargo', 'Fargo'],
  ['gigi', 'Gigi'],
  ['heat', 'Heat'],
  ['ikiru', 'Ikiru'],
  ['jaws', 'Jaws'],
  ['klute', 'Klute'],
].map(([id, title]) => ({ id, title }));

const SHOWS = [
  ['bluey', 'Bluey'],
  ['harbor', 'Harbor & Vine'],
  ['lost', 'Lost'],
].map(([id, title]) => ({ id, title }));

/** Every title but _Heat_, A to Z whatever the kind or the case. */
const TWELVE = [
  movie('amelie'),
  series('bluey'),
  movie('coco'),
  movie('dune'),
  movie('evita'),
  movie('fargo'),
  movie('gigi'),
  HARBOR,
  movie('ikiru'),
  JAWS,
  movie('klute'),
  series('lost'),
];

const TREE: LibraryTree = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
  ],
  titles: [
    ...FILMS.map((film) =>
      makeLibraryMovie({ ...film, libraryFolderId: 'f1' })
    ),
    ...SHOWS.map((show) =>
      makeLibrarySeries({ ...show, libraryFolderId: 'f2' })
    ),
  ].sort((a, b) => a.title.localeCompare(b.title)),
};

/** What the playlist routes know of each title. */
const KNOWN = {
  ...Object.fromEntries(
    FILMS.map(({ id, title }) => [`movie:${id}`, { title }])
  ),
  ...Object.fromEntries(
    SHOWS.map(({ id, title }) => [`series:${id}`, { title }])
  ),
  'movie:ronin': { title: 'Ronin' },
  'season:harbor:2': { title: 'Harbor & Vine', episodeCount: 8 },
  'season:harbor:9': { title: 'Harbor & Vine', episodeCount: 0 },
};

let api: ReturnType<typeof fakePlaylistsApi>;

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      withLibraryTree((input, init) => {
        const { pathname } = new URL(String(input), 'http://localhost');
        if (pathname === '/api/movies') {
          return Promise.resolve(
            okResponse({
              movies: FILMS.map((film) => makeMovie(film)),
              continueWatching: [],
            })
          );
        }
        if (pathname === '/api/series') {
          return Promise.resolve(
            okResponse({
              series: SHOWS.map((show) => makeSeries(show)),
              episodeCount: 0,
              continueWatching: [],
            })
          );
        }
        return api.fetch(input, init);
      }, TREE)
    )
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Opens _Friday_ holding `items`. */
async function openFriday(items: PlaylistItemRef[]) {
  api = fakePlaylistsApi(
    [makePlaylist({ id: 'fri', name: 'Friday', items })],
    {},
    KNOWN
  );
  render(
    <ThemeProvider theme={theme}>
      <DisplayPreferenceContext.Provider
        value={makeDisplayPreferenceApi({ tmdbRatings: false })}
      >
        <MemoryRouter initialEntries={['/playlist/fri']}>
          <SnackbarProvider>
            <Routes>
              <Route path="/playlist/:id" element={<PlaylistPage />} />
            </Routes>
          </SnackbarProvider>
        </MemoryRouter>
      </DisplayPreferenceContext.Provider>
    </ThemeProvider>
  );
  await screen.findByRole('heading', { level: 1, name: 'Friday' });
}

const addTitles = () =>
  screen.getAllByRole('button', { name: 'Add titles' })[0];
const dialog = () =>
  screen.getByRole('dialog', { name: 'Add titles to “Friday”' });
const inDialog = () => within(dialog());
const tab = (name: string) =>
  within(inDialog().getByRole('group', { name: 'Add from' })).getByRole(
    'button',
    { name }
  );
const done = () => inDialog().getByText('Done', { selector: 'button, span' });

/** _Add N titles_, or `null` while nothing is picked. */
const addButton = () =>
  inDialog().queryByRole('button', { name: /^Add \d+ titles?$/ });

/** Opens the dialog on _Folders_, and waits for its tree. */
async function openFolders() {
  await userEvent.click(addTitles());
  await userEvent.click(tab('Folders'));
  await inDialog().findByText(MOVIES);
}

const expandAll = () =>
  userEvent.click(inDialog().getByRole('button', { name: 'Expand folders' }));

/** The tree's row a title or a folder is named on. */
function treeRow(name: string) {
  const found = inDialog().getByText(name).closest('[role="treeitem"]');
  if (!(found instanceof HTMLElement)) throw new Error(`no row ${name}`);
  return found;
}

const tickOf = (name: string) => within(treeRow(name)).queryByRole('checkbox');
const isIn = (name: string) =>
  within(treeRow(name)).queryByText('In playlist') !== null;

/** Picks each title or folder by its tick. */
async function pick(...names: string[]) {
  for (const name of names) {
    const tick = tickOf(name);
    if (tick === null) throw new Error(`${name} has no tick`);
    await userEvent.click(tick);
  }
}

async function pressAdd(label: string) {
  await userEvent.click(inDialog().getByRole('button', { name: label }));
}

/** The page's rows, top to bottom, with the dialog closed. */
const rows = () =>
  screen.queryAllByRole('listitem').map((row) => row.textContent ?? '');

const undos = () => screen.queryAllByRole('button', { name: 'Undo' });
const stored = () => api.stored('fri')?.items;

describe('PlaylistPage: Add titles, Folders', () => {
  it('draws the Library tree, its folders collapsed, under the tree’s own search alone', async () => {
    await openFriday([]);
    await openFolders();

    expect(tab('Folders').getAttribute('aria-pressed')).toBe('true');
    expect(
      inDialog().getByRole('tree', { name: 'Library folders and their titles' })
    ).toBeDefined();
    expect(inDialog().getAllByRole('treeitem')).toHaveLength(2);
    expect(
      inDialog()
        .getAllByRole('textbox')
        .map((field) => field.getAttribute('placeholder'))
    ).toEqual(['Search titles']);
  });

  it('says that a folder’s tick picks every title in it', async () => {
    await openFriday([]);
    await openFolders();

    expect(
      inDialog().getByText('Tick a folder to pick every title in it.')
    ).toBeDefined();
    expect(
      inDialog().queryByText('A season is added from its own page.')
    ).toBeNull();
  });

  it('marks a series in when the whole of it is, not one of its seasons', async () => {
    await openFriday([SEASON_2, series('bluey'), HEAT]);
    await openFolders();
    await expandAll();

    expect(isIn('Bluey')).toBe(true);
    expect(isIn('Heat')).toBe(true);
    expect(isIn('Harbor & Vine')).toBe(false);
    expect(tickOf('Harbor & Vine')).not.toBeNull();
  });

  it('starts over on another tab, and when the dialog is opened again', async () => {
    await openFriday([]);
    await openFolders();
    const startedOver = () => {
      expect(inDialog().getAllByRole('treeitem')).toHaveLength(2);
      expect(addButton()).toBeNull();
      expect(tickOf(MOVIES)?.getAttribute('aria-checked')).toBe('false');
    };
    await expandAll();
    await pick('Jaws');
    expect(addButton()?.textContent).toBe('Add 1 title');

    await userEvent.click(tab('Movies'));
    expect(addButton()).toBeNull();
    await userEvent.click(tab('Folders'));
    await inDialog().findByText(MOVIES);
    startedOver();

    await expandAll();
    await pick('Jaws');
    await userEvent.click(done());
    await openFolders();
    startedOver();
  });
});

describe('PlaylistPage: Add N titles', () => {
  it('counts what it adds, and isn’t there with nothing picked', async () => {
    await openFriday([HEAT]);
    await openFolders();
    await expandAll();
    expect(addButton()).toBeNull();

    await pick('Jaws');
    expect(addButton()?.textContent).toBe('Add 1 title');

    // Nine films, _Heat_ being in already.
    await pick(MOVIES);
    expect(addButton()?.textContent).toBe('Add 9 titles');

    await pick(MOVIES);
    expect(addButton()).toBeNull();
  });

  it('adds them in one save, A to Z after what is there, a hidden season kept', async () => {
    await openFriday([RONIN, HEAT, HIDDEN]);
    await openFolders();
    await pick(SERIES, MOVIES);

    await pressAdd('Add 12 titles');

    await waitFor(() =>
      expect(api.saves).toEqual([
        { id: 'fri', items: [RONIN, HEAT, HIDDEN, ...TWELVE] },
      ])
    );
  });

  it('says so with one Undo, which takes all twelve out', async () => {
    await openFriday([RONIN, HEAT, HIDDEN]);
    await openFolders();
    await pick(SERIES, MOVIES);
    await pressAdd('Add 12 titles');

    expect(
      await screen.findByText('Added 12 titles to “Friday”.')
    ).toBeDefined();
    expect(undos()).toHaveLength(1);

    await userEvent.click(undos()[0]);

    await waitFor(() => expect(stored()).toEqual([RONIN, HEAT, HIDDEN]));
    expect(undos()).toEqual([]);
    await expandAll();
    await waitFor(() => expect(isIn('Jaws')).toBe(false));
    expect(isIn('Heat')).toBe(true);
  });

  it('says one title as one, and takes the Undo before it off', async () => {
    await openFriday([]);
    await openFolders();
    await expandAll();
    await pick('Jaws', 'Lost');
    await pressAdd('Add 2 titles');
    await screen.findByText('Added 2 titles to “Friday”.');

    await pick('Heat');
    await pressAdd('Add 1 title');

    expect(await screen.findByText('Added 1 title to “Friday”.')).toBeDefined();
    await waitFor(() =>
      expect(screen.queryByText('Added 2 titles to “Friday”.')).toBeNull()
    );
    expect(undos()).toHaveLength(1);
    expect(stored()).toEqual([JAWS, series('lost'), HEAT]);
  });

  it('shows them at once, in the tree and on the page', async () => {
    await openFriday([RONIN, SEASON_2]);
    await openFolders();
    await expandAll();
    await pick('Jaws', 'Bluey');
    api.hold();

    await pressAdd('Add 2 titles');

    expect([isIn('Jaws'), isIn('Bluey')]).toEqual([true, true]);
    expect([tickOf('Jaws'), tickOf('Bluey')]).toEqual([null, null]);
    expect(addButton()).toBeNull();
    // In the dialog’s heading: no folder holds four.
    expect(inDialog().getByText(/^4 titles/)).toBeDefined();

    await userEvent.click(done());
    const expected = [/Ronin/, /Season 2/, /Bluey.*Series/, /Jaws.*Movie/].map(
      (row) => expect.stringMatching(row) as string
    );
    expect(rows()).toEqual(expected);

    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(rows()).toEqual(expected);
  });

  it('is put back in silence when refused', async () => {
    await openFriday([RONIN]);
    await openFolders();
    await expandAll();
    await pick('Jaws', 'Bluey');
    api.hold();
    await pressAdd('Add 2 titles');
    await waitFor(() => expect(api.held).toHaveLength(1));

    await api.held[0].refuse();

    expect([isIn('Jaws'), isIn('Bluey')]).toEqual([false, false]);
    expect(stored()).toEqual([RONIN]);
    expect(screen.queryAllByRole('status')).toEqual([]);
    expect(screen.queryAllByRole('alert')).toEqual([]);
  });

  it('leaves out a picked title that an Undo has put back meanwhile', async () => {
    await openFriday([HEAT, RONIN]);
    await userEvent.click(
      screen.getByRole('button', { name: 'More for Heat' })
    );
    await userEvent.click(
      screen.getByRole('menuitem', { name: 'Remove from playlist' })
    );
    await screen.findByRole('button', { name: 'Undo' });
    await openFolders();
    await expandAll();
    await pick('Heat', 'Jaws');
    expect(addButton()?.textContent).toBe('Add 2 titles');

    await userEvent.click(undos()[0]);

    await waitFor(() => expect(isIn('Heat')).toBe(true));
    await waitFor(() => expect(addButton()?.textContent).toBe('Add 1 title'));
    await pressAdd('Add 1 title');
    await waitFor(() => expect(stored()).toEqual([HEAT, RONIN, JAWS]));
  });
});

describe('PlaylistPage: Folders in the dialog’s one size', () => {
  it('scrolls the tree inside it, Add and Done staying put', async () => {
    await openFriday([]);
    await openFolders();
    await expandAll();
    await pick('Jaws');

    const { width, height } = resolvedStyle(dialog());
    expect({ width, height }).toEqual({ width: '640px', height: '620px' });

    /** How many boxes around `element` scroll, inside the dialog. */
    const scrollers = (element: HTMLElement) => {
      let count = 0;
      for (
        let box = element.parentElement;
        box !== null && dialog().contains(box);
        box = box.parentElement
      ) {
        const style = resolvedStyle(box);
        if ((style['overflow-y'] ?? style.overflow) === 'auto') count += 1;
      }
      return count;
    };
    expect(scrollers(treeRow('Jaws'))).toBe(1);
    expect(scrollers(addButton()!)).toBe(0);
    expect(scrollers(done())).toBe(0);
  });

  it('keeps the tree’s gutter, so opening a folder moves no row sideways', async () => {
    await openFriday([]);
    await openFolders();
    await expandAll();

    expect(gutterAround(treeRow('Jaws'))).toBe('stable');
  });
});

describe('PlaylistPage: Folders by keyboard', () => {
  it('is reached, picked from and added from, the focus staying in the dialog', async () => {
    await openFriday([RONIN]);
    const user = userEvent.setup();
    /** Tabs until `reached`, or gives up. */
    const tabTo = async (reached: () => boolean) => {
      for (let i = 0; i < 20 && !reached(); i++) await user.tab();
      expect(reached()).toBe(true);
    };
    const on = (element: () => HTMLElement | null) => () =>
      document.activeElement === element();
    addTitles().focus();
    await user.keyboard('{Enter}');

    await tabTo(on(() => tab('Folders')));
    await user.keyboard('{Enter}');
    await inDialog().findByText(MOVIES);

    const tree = () => inDialog().getByRole('tree');
    await tabTo(() => tree().contains(document.activeElement));
    // The folder's tick is a stop beside its row; the arrows start from either.
    await user.keyboard('{ArrowRight}');
    await inDialog().findByText('Jaws');
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement?.closest('[role="treeitem"]')).toBe(
      treeRow('amelie')
    );
    await user.keyboard(' ');
    expect(addButton()?.textContent).toBe('Add 1 title');

    await tabTo(on(addButton));
    await user.keyboard('{Enter}');

    await waitFor(() => expect(stored()).toEqual([RONIN, movie('amelie')]));
    expect(addButton()).toBeNull();
    expect(dialog().contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(addTitles());
  });
});
