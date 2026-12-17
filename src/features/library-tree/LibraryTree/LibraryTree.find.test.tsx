import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { LibraryTree } from './LibraryTree';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import type { LibraryTree as LibraryTreeRead } from '@/types';
import { theme } from '@/styles/theme';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 85 — Library tree, Phase 2: "finding a title" (issue #795).
 *
 * `<LibraryTree mode="manage">`'s toolbar, two rows over the tree: _Search
 * titles_ (the title alone, case folded, the hit marked, settled by
 * **Settled text** so the tree redraws only once the typing stops), the
 * _All N_ / _Movies N_ / _Series N_ pill, the Genre filter (_All Genres_
 * then every held genre A to Z), the _No details N_ and _Can’t be reached N_
 * chips (counted over the whole library), the summary, _Clear filters_
 * whenever a filter is on, _Expand folders_ and _Collapse all_. Under a
 * filter every root without a match hides and every root with one opens,
 * unless closed under it; nothing matching draws _No titles match. Clear
 * the filters to see every folder._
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
  fetchMock.mockImplementation(() => Promise.resolve(okResponse(LIBRARY)));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';
const MEDIA = 'C:\\FamilyFlix\\media';

const LIBRARY: LibraryTreeRead = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
    { id: null, path: MEDIA, reachable: true, scanned: true },
  ],
  titles: [
    makeLibrarySeries({
      id: 's1',
      title: 'Bluey',
      libraryFolderId: 'f2',
      genres: ['Animation', 'Family'],
    }),
    makeLibraryMovie({
      id: 'm1',
      title: 'Coco',
      libraryFolderId: null,
      genres: ['Animation', 'Music'],
      details: 'none',
    }),
    makeLibraryMovie({
      id: 'm2',
      title: 'Die Hard',
      libraryFolderId: 'f1',
      genres: ['Action', 'Thriller'],
      linkedFiles: 'unreachable',
    }),
    makeLibraryMovie({
      id: 'm3',
      title: 'Heat',
      libraryFolderId: 'f1',
      genres: ['Crime', 'Western'],
    }),
  ],
};

function renderTree() {
  return render(
    <MemoryRouter>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <LibraryTree mode="manage" />
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

/** Wait for the read to have landed: the first folder row is drawn. */
const loaded = () =>
  waitFor(() => expect(screen.queryByText(MOVIES)).not.toBeNull());

const searchBox = () => screen.getByRole('textbox', { name: 'Search titles' });

const type = (text: string) =>
  fireEvent.change(searchBox(), { target: { value: text } });

const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

const drawn = (text: string) => screen.queryByText(text) !== null;

const NAMES = ['Bluey', 'Coco', 'Die Hard', 'Heat'];

/** The Title folders drawn, top to bottom. */
const titlesDrawn = () =>
  screen
    .queryAllByRole('treeitem')
    .flatMap((row) =>
      NAMES.filter((name) => row.textContent?.includes(name) === true)
    );

describe('LibraryTree — the toolbar', () => {
  it('draws Search titles, the kind pill, the Genre filter and both chips with their counts', async () => {
    renderTree();
    await loaded();

    expect(searchBox()).toBeDefined();
    const kinds = screen.getByRole('group', { name: 'Kind' });
    expect(
      Array.from(kinds.querySelectorAll('button')).map(
        (button) => button.textContent
      )
    ).toEqual(['All 4', 'Movies 3', 'Series 1']);
    expect(
      screen.getByRole('button', { name: 'Genre: All Genres' })
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'No details 1' })).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Can’t be reached 1' })
    ).toBeDefined();
  });

  it('draws the summary, Expand folders and Collapse all, and no Clear filters, with no filter on', async () => {
    renderTree();
    await loaded();

    expect(screen.getByText('4 titles in 2 folders')).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Expand folders' })
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'Collapse all' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  });
});

describe('LibraryTree — the search', () => {
  it('redraws the tree only once the search settles', async () => {
    renderTree();
    await loaded();

    type('hard');

    expect(searchBox()).toHaveProperty('value', 'hard');
    expect(drawn(SERIES)).toBe(true);
    expect(titlesDrawn()).toEqual([]);

    await waitFor(() => expect(drawn(SERIES)).toBe(false));
    expect(titlesDrawn()).toEqual(['Die Hard']);
  });

  it('matches the title case folded, and marks the hit in its own case', async () => {
    const { container } = renderTree();
    await loaded();

    type('HARD');

    await waitFor(() => expect(titlesDrawn()).toEqual(['Die Hard']));
    const marks = Array.from(container.querySelectorAll('mark'));
    expect(marks.map((mark) => mark.textContent)).toEqual(['Hard']);
  });

  it('counts a root’s matches of its whole, and the summary the matches of the library', async () => {
    renderTree();
    await loaded();

    type('hard');

    await waitFor(() => expect(drawn('1 of 2 titles')).toBe(true));
    expect(screen.getByText('1 of 4 titles')).toBeDefined();
  });
});

describe('LibraryTree — the kind pill', () => {
  it('keeps only the series under Series, its root opened', async () => {
    renderTree();
    await loaded();

    fireEvent.click(screen.getByRole('button', { name: 'Series 1' }));

    await waitFor(() => expect(drawn(MOVIES)).toBe(false));
    expect(drawn(SERIES)).toBe(true);
    expect(drawn('Added in FamilyFlix')).toBe(false);
    expect(titlesDrawn()).toEqual(['Bluey']);
  });
});

describe('LibraryTree — the Genre filter', () => {
  it('offers All Genres, then every held genre A to Z', async () => {
    renderTree();
    await loaded();

    press('Genre: All Genres');

    await waitFor(() =>
      expect(screen.getAllByRole('menuitem').length).toBeGreaterThan(1)
    );
    expect(
      screen.getAllByRole('menuitem').map((row) => row.textContent)
    ).toEqual([
      'All Genres',
      'Action',
      'Animation',
      'Crime',
      'Family',
      'Music',
      'Thriller',
      'Western',
    ]);
  });

  it('finds a title holding the genre at any place', async () => {
    renderTree();
    await loaded();

    press('Genre: All Genres');
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Western' }));

    await waitFor(() => expect(titlesDrawn()).toEqual(['Heat']));
    expect(
      screen.getByRole('button', { name: 'Genre: Western' })
    ).toBeDefined();
  });
});

describe('LibraryTree — the chips', () => {
  it('keeps the titles with no details under No details', async () => {
    renderTree();
    await loaded();

    press('No details 1');

    await waitFor(() => expect(titlesDrawn()).toEqual(['Coco']));
  });

  it('keeps a title meeting either chip when both are on', async () => {
    renderTree();
    await loaded();

    press('No details 1');
    press('Can’t be reached 1');

    await waitFor(() => expect(titlesDrawn()).toEqual(['Die Hard', 'Coco']));
  });
});

describe('LibraryTree — open state under a filter', () => {
  it('keeps a root closed under the filter closed', async () => {
    renderTree();
    await loaded();

    fireEvent.click(screen.getByRole('button', { name: 'Movies 3' }));
    await waitFor(() =>
      expect(titlesDrawn()).toEqual(['Die Hard', 'Heat', 'Coco'])
    );

    fireEvent.click(screen.getByText(MOVIES));

    await waitFor(() => expect(titlesDrawn()).toEqual(['Coco']));
    expect(drawn(MOVIES)).toBe(true);
  });
});

describe('LibraryTree — Clear filters and the no-match note', () => {
  it('shows Clear filters whenever a filter is on', async () => {
    renderTree();
    await loaded();

    press('No details 1');

    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Clear filters' })
      ).not.toBeNull()
    );
  });

  it('restores the whole tree on Clear filters', async () => {
    renderTree();
    await loaded();

    type('hard');
    await waitFor(() => expect(drawn(SERIES)).toBe(false));

    press('Clear filters');

    await waitFor(() => expect(drawn(SERIES)).toBe(true));
    expect(drawn(MOVIES)).toBe(true);
    expect(drawn('Added in FamilyFlix')).toBe(true);
    expect(searchBox()).toHaveProperty('value', '');
    expect(screen.getByText('4 titles in 2 folders')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  });

  it('draws No titles match. when nothing matches', async () => {
    renderTree();
    await loaded();

    type('zzz');

    await waitFor(() =>
      expect(
        drawn('No titles match. Clear the filters to see every folder.')
      ).toBe(true)
    );
    expect(drawn(MOVIES)).toBe(false);
  });
});

describe('LibraryTree — Expand folders and Collapse all', () => {
  it('opens every root on Expand folders', async () => {
    renderTree();
    await loaded();

    press('Expand folders');

    await waitFor(() =>
      expect(titlesDrawn()).toEqual(['Die Hard', 'Heat', 'Bluey', 'Coco'])
    );
    const roots = screen
      .getAllByRole('treeitem')
      .filter((row) => row.getAttribute('aria-level') === '1');
    expect(roots.map((row) => row.getAttribute('aria-expanded'))).toEqual([
      'true',
      'true',
      'true',
    ]);
  });

  it('closes every root on Collapse all', async () => {
    renderTree();
    await loaded();

    press('Expand folders');
    await waitFor(() => expect(titlesDrawn()).toHaveLength(4));

    press('Collapse all');

    await waitFor(() => expect(titlesDrawn()).toEqual([]));
    const roots = screen
      .getAllByRole('treeitem')
      .filter((row) => row.getAttribute('aria-level') === '1');
    expect(roots.map((row) => row.getAttribute('aria-expanded'))).toEqual([
      'false',
      'false',
      'false',
    ]);
  });
});
