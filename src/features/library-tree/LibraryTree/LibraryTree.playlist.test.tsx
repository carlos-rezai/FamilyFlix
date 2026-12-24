import { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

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
 * 89, Playlists, Phase 11 (issue #851): `<LibraryTree mode="playlist">`, the
 * **Add titles dialog**'s _Folders_. As `pick`, its host holds the **Pick**
 * and every row ticks from arrival, but a title's press ticks it and no title
 * opens. The titles of `inPlaylist` read _In playlist_ and can't be ticked,
 * by their folder's tick either.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

/** _Heat_ and _Bluey_ share an id: a movie's and a series' are apart. */
const LIBRARY: LibraryTreeRead = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
  ],
  titles: [
    makeLibrarySeries({
      id: '1',
      title: 'Bluey',
      libraryFolderId: 'f2',
      genres: ['Animation'],
    }),
    makeLibraryMovie({
      id: '2',
      title: 'Coco',
      libraryFolderId: 'f1',
      genres: ['Animation'],
    }),
    makeLibrarySeries({ id: '5', title: 'Dark', libraryFolderId: 'f2' }),
    makeLibraryMovie({
      id: '1',
      title: 'Heat',
      libraryFolderId: 'f1',
      linkedFiles: 'folder',
    }),
    makeLibraryMovie({ id: '3', title: 'Heathers', libraryFolderId: 'f1' }),
    makeLibraryMovie({ id: '4', title: 'Heatwave', libraryFolderId: 'f1' }),
  ],
};

const NONE: TitlePick = { movieIds: [], seriesIds: [] };
const HEAT_IN: TitlePick = { movieIds: ['1'], seriesIds: [] };

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>((input) =>
    String(input) === '/api/library-tree'
      ? Promise.resolve(okResponse(LIBRARY))
      : Promise.reject(new Error(`Unexpected ${String(input)}`))
  );
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The tree over a host that keeps each **Pick** it is handed. */
async function renderPlaylist(inPlaylist: TitlePick = HEAT_IN) {
  const onPick = vi.fn<(pick: TitlePick) => void>();
  function Host() {
    const [pick, setPick] = useState(NONE);
    return (
      <LibraryTree
        mode="playlist"
        inPlaylist={inPlaylist}
        pick={pick}
        onPick={(next) => {
          onPick(next);
          setPick(next);
        }}
      />
    );
  }
  render(
    <MemoryRouter>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <SnackbarProvider>
            <Host />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
  await screen.findByText(MOVIES);

  return {
    onPick,
    /** The Pick last handed over, each list in id order. */
    picked: (): TitlePick => {
      const { movieIds, seriesIds } = onPick.mock.lastCall?.[0] ?? NONE;
      return {
        movieIds: [...movieIds].sort(),
        seriesIds: [...seriesIds].sort(),
      };
    },
  };
}

const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
const expandAll = () => press('Expand folders');

/** The row a title or a folder is named on. */
function row(name: string) {
  const found = screen.getByText(name).closest('[role="treeitem"]');
  if (!(found instanceof HTMLElement)) throw new Error(`no row ${name}`);
  return found;
}

const tickOf = (name: string) => within(row(name)).queryByRole('checkbox');

/** Whether a row is ticked; `null` when it has no tick. */
const ticked = (name: string) =>
  tickOf(name)?.getAttribute('aria-checked') ?? null;

const folderTick = (name: string) => screen.getByRole('checkbox', { name });

const TITLES = ['Bluey', 'Coco', 'Dark', 'Heat', 'Heathers', 'Heatwave'];
/** The titles drawn, of either kind, A to Z. */
const drawn = () =>
  TITLES.filter((title) =>
    screen
      .queryAllByRole('treeitem')
      .some(
        (item) =>
          item.getAttribute('aria-level') === '2' &&
          Array.from(item.querySelectorAll('span')).some(
            (span) => span.textContent === title
          )
      )
  );

const search = (text: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Search titles' }), {
    target: { value: text },
  });

describe('LibraryTree, playlist: the rows', () => {
  it('starts every folder collapsed, a tick on each', async () => {
    await renderPlaylist();

    expect(drawn()).toEqual([]);
    expect(row(MOVIES).getAttribute('aria-expanded')).toBe('false');
    expect(row(SERIES).getAttribute('aria-expanded')).toBe('false');
    expect(ticked(MOVIES)).toBe('false');
    expect(ticked(SERIES)).toBe('false');
  });

  it('ticks a title on its press, lets it go on the next, and never opens it', async () => {
    const { picked } = await renderPlaylist();
    expandAll();

    fireEvent.click(screen.getByText('Coco'));
    fireEvent.click(screen.getByText('Bluey'));

    expect(ticked('Coco')).toBe('true');
    expect(picked()).toEqual({ movieIds: ['2'], seriesIds: ['1'] });

    fireEvent.click(screen.getByText('Coco'));

    expect(ticked('Coco')).toBe('false');
    expect(picked()).toEqual({ movieIds: [], seriesIds: ['1'] });
    expect(row('Coco').hasAttribute('aria-expanded')).toBe(false);
    expect(row('Bluey').hasAttribute('aria-expanded')).toBe(false);
    // Its files are never asked for: the tree's own read is the only one.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('ticks a title on its tick', async () => {
    const { picked } = await renderPlaylist();
    expandAll();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Pick “Coco”' }));

    expect(ticked('Coco')).toBe('true');
    expect(picked()).toEqual({ movieIds: ['2'], seriesIds: [] });
  });

  it('draws no menu, and none of Manage library’s controls', async () => {
    await renderPlaylist();
    expandAll();

    expect(screen.queryAllByRole('button', { name: /^More / })).toEqual([]);
    for (const name of [/^Select$/, /^No details/, /^Can’t be reached/]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });
});

describe('LibraryTree, playlist: the titles already in', () => {
  it('reads In playlist on them alone, and no title Copied or Linked', async () => {
    await renderPlaylist();
    expandAll();

    expect(
      TITLES.filter((title) => within(row(title)).queryByText('In playlist'))
    ).toEqual(['Heat']);
    expect(screen.queryByText('Copied')).toBeNull();
    expect(screen.queryByText('Linked')).toBeNull();
  });

  it('gives them no tick, and picks nothing on their press', async () => {
    const { onPick } = await renderPlaylist();
    expandAll();
    expect(TITLES.filter((title) => tickOf(title) === null)).toEqual(['Heat']);

    fireEvent.click(screen.getByText('Heat'));

    expect(onPick).not.toHaveBeenCalled();
    expect(row('Heat').hasAttribute('aria-expanded')).toBe(false);
  });

  it('leaves them out of their folder’s tick, its name and its state', async () => {
    const { picked } = await renderPlaylist();
    expandAll();
    const all = 'Pick all 3 titles in D:\\Movies';

    fireEvent.click(folderTick(all));

    expect(picked()).toEqual({ movieIds: ['2', '3', '4'], seriesIds: [] });
    expect(ticked(MOVIES)).toBe('true');

    fireEvent.click(screen.getByText('Coco'));
    expect(ticked(MOVIES)).toBe('mixed');
    fireEvent.click(screen.getByText('Coco'));

    fireEvent.click(folderTick(all));
    expect(picked()).toEqual(NONE);
    expect(ticked(MOVIES)).toBe('false');
  });

  it('gives a folder no tick once every title in it is in', async () => {
    await renderPlaylist({ movieIds: [], seriesIds: ['1', '5'] });

    expect(tickOf(SERIES)).toBeNull();
    expect(ticked(MOVIES)).toBe('false');
  });
});

describe('LibraryTree, playlist: the search and the filters', () => {
  it('narrow the titles, the counts and the folder’s tick, keeping what was picked', async () => {
    const { picked } = await renderPlaylist();
    expandAll();
    fireEvent.click(screen.getByText('Coco'));

    search('HEAT');
    await waitFor(() =>
      expect(drawn()).toEqual(['Heat', 'Heathers', 'Heatwave'])
    );
    expect(within(row(MOVIES)).getByText('3 of 4 titles')).toBeDefined();
    expect(screen.getByText('3 of 6 titles')).toBeDefined();

    // _Heat_ matches, and is in already.
    fireEvent.click(folderTick('Pick all 2 titles in D:\\Movies'));
    expect(picked()).toEqual({ movieIds: ['2', '3', '4'], seriesIds: [] });

    press('Clear filters');
    await waitFor(() => expect(drawn()).toEqual(TITLES));
    expect(ticked('Coco')).toBe('true');
  });

  it('narrow by kind and by genre', async () => {
    await renderPlaylist();

    press('Series 2');
    expect(drawn()).toEqual(['Bluey', 'Dark']);

    press('Genre: All Genres');
    fireEvent.click(screen.getByText('Animation'));
    expect(drawn()).toEqual(['Bluey']);

    press('All 6');
    expect(drawn()).toEqual(['Bluey', 'Coco']);
  });
});

describe('LibraryTree, playlist: the bar', () => {
  it('counts the Pick and offers only Clear selection, which drops it', async () => {
    const { picked } = await renderPlaylist();
    expandAll();
    expect(screen.queryByRole('region', { name: 'Selection' })).toBeNull();
    fireEvent.click(screen.getByText('Coco'));
    fireEvent.click(screen.getByText('Bluey'));

    const bar = within(screen.getByRole('region', { name: 'Selection' }));
    expect(bar.getByText('2 titles picked')).toBeDefined();
    expect(
      bar.getAllByRole('button').map((button) => button.textContent)
    ).toEqual(['Clear selection']);

    fireEvent.click(bar.getByRole('button'));

    expect(picked()).toEqual(NONE);
    expect(screen.queryByRole('region', { name: 'Selection' })).toBeNull();
  });
});

describe('LibraryTree, playlist: the keys', () => {
  const focusedRow = () =>
    document.activeElement?.closest('[role="treeitem"]') ?? null;

  it('open a folder, tick a title on Space or Enter, and open no title', async () => {
    const { picked } = await renderPlaylist();
    const user = userEvent.setup();
    within(row(MOVIES)).getByRole('button').focus();

    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(focusedRow()).toBe(row('Coco'));

    await user.keyboard('{ArrowRight}');
    expect(focusedRow()).toBe(row('Coco'));
    expect(row('Coco').hasAttribute('aria-expanded')).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.keyboard(' ');
    expect(picked()).toEqual({ movieIds: ['2'], seriesIds: [] });
    await user.keyboard('{Enter}');
    expect(picked()).toEqual(NONE);

    // Straight to the folder: the title was never opened, to be closed first.
    await user.keyboard('{ArrowLeft}');
    expect(focusedRow()).toBe(row(MOVIES));
  });

  it('reach a title already in, which Space doesn’t tick', async () => {
    const { onPick } = await renderPlaylist();
    const user = userEvent.setup();
    within(row(MOVIES)).getByRole('button').focus();

    await user.keyboard('{ArrowRight}{ArrowDown}{ArrowDown}');
    expect(focusedRow()).toBe(row('Heat'));
    await user.keyboard(' ');

    expect(onPick).not.toHaveBeenCalled();
    expect(row('Heat').hasAttribute('aria-expanded')).toBe(false);
  });
});
