import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

import { LibraryTree } from './LibraryTree';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import type { LibraryTree as LibraryTreeRead } from '@/types';
import { theme } from '@/styles/theme';
import { LocationProbe } from '@/test-support/LocationProbe/LocationProbe';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 85 — Library tree, Phase 3: "keyboard, accessibility and Tree memory"
 * (issue #796).
 *
 * The **Tree memory**: the search, kind, genre, chips, open roots and page
 * sizes kept per history entry, keyed by `location.key` as
 * `useRestoredScroll` keeps the scroll. A remount on the same entry (Back
 * from a title's page) finds the tree as it was left; a new entry (a new
 * visit from Settings) starts clean, all collapsed. Never the URL, never
 * `sessionStorage`.
 *
 * The wire is a stubbed `fetch` answering `GET /api/library-tree`.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn<FetchFn>(() => Promise.resolve(okResponse(LIBRARY)))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

/** 30 films under Movies: 25 drawn, then _Show 5 more_. Film 01 has no details. */
const FILMS = Array.from({ length: 30 }, (_, index) => {
  const n = String(index + 1).padStart(2, '0');
  return makeLibraryMovie({
    id: `m${n}`,
    title: `Film ${n}`,
    libraryFolderId: 'f1',
    genres: n === '07' ? ['Western'] : ['Drama'],
    details: n === '01' ? 'none' : 'own',
  });
});

const LIBRARY: LibraryTreeRead = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
  ],
  titles: [
    ...FILMS,
    makeLibrarySeries({
      id: 's1',
      title: 'Bluey',
      libraryFolderId: 'f2',
      genres: ['Western'],
    }),
  ],
};

/** The app's navigation, reduced to the moves a memory test needs. */
function Nav() {
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => navigate('/movie/m01')}>
        open a title’s page
      </button>
      <button type="button" onClick={() => navigate('/settings/library')}>
        open Manage library
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        history step back
      </button>
    </>
  );
}

/**
 * Opened from Settings, as the Manage library row does: Settings at the
 * first entry, the tree at a second with a key of its own.
 */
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
            <Route path="/settings" element={<p>the settings hub</p>} />
            <Route
              path="/settings/library"
              element={<LibraryTree mode="manage" />}
            />
            <Route path="/movie/:id" element={<p>the title’s page</p>} />
          </Routes>
          <Nav />
          <LocationProbe />
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const loaded = () =>
  waitFor(() => expect(screen.queryByText(MOVIES)).not.toBeNull());

const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

const searchBox = () => screen.getByRole('textbox', { name: 'Search titles' });

/** The Title folders drawn, top to bottom, by their words. */
const titlesDrawn = () =>
  screen
    .queryAllByRole('treeitem')
    .filter((item) => item.getAttribute('aria-level') === '2')
    .map((item) => item.textContent ?? '');

const pressed = (name: string) =>
  screen.getByRole('button', { name }).getAttribute('aria-pressed');

const rootExpanded = (path: string) =>
  screen
    .getAllByRole('treeitem')
    .find((item) => item.textContent?.includes(path) === true)
    ?.getAttribute('aria-expanded');

/** To a title's page, then Back onto the tree's own entry. */
async function toTitleAndBack() {
  press('open a title’s page');
  await screen.findByText('the title’s page');
  press('history step back');
  await loaded();
}

describe('LibraryTree — Tree memory on the same entry', () => {
  it('finds the open roots and their page sizes as they were left', async () => {
    renderTree();
    await loaded();
    fireEvent.click(screen.getByText(MOVIES));
    fireEvent.click(screen.getByText('Show 5 more'));
    await waitFor(() => expect(titlesDrawn()).toHaveLength(30));

    await toTitleAndBack();

    await waitFor(() => expect(titlesDrawn()).toHaveLength(30));
    expect(rootExpanded(MOVIES)).toBe('true');
    expect(rootExpanded(SERIES)).toBe('false');
  });

  it('finds the search, the kind and a chip as they were left', async () => {
    renderTree();
    await loaded();
    fireEvent.change(searchBox(), { target: { value: 'film 0' } });
    await waitFor(() => expect(screen.queryByText(SERIES)).toBeNull());
    press('Movies 30');
    press('No details 1');
    await waitFor(() => expect(titlesDrawn()).toHaveLength(1));

    await toTitleAndBack();

    await waitFor(() => expect(titlesDrawn()).toHaveLength(1));
    expect(titlesDrawn()[0]).toContain('Film 01');
    expect(searchBox()).toHaveProperty('value', 'film 0');
    expect(pressed('Movies 30')).toBe('true');
    expect(pressed('No details 1')).toBe('true');
  });

  it('finds the genre as it was left', async () => {
    renderTree();
    await loaded();
    press('Genre: All Genres');
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Western' }));
    await waitFor(() => expect(titlesDrawn()).toHaveLength(2));

    await toTitleAndBack();

    await waitFor(() => expect(titlesDrawn()).toHaveLength(2));
    expect(
      screen.getByRole('button', { name: 'Genre: Western' })
    ).toBeDefined();
  });

  it('keeps it in neither the URL nor sessionStorage', async () => {
    renderTree();
    await loaded();
    fireEvent.click(screen.getByText(MOVIES));
    fireEvent.change(searchBox(), { target: { value: 'film' } });
    press('Movies 30');

    await toTitleAndBack();

    await waitFor(() => expect(searchBox()).toHaveProperty('value', 'film'));
    expect(screen.getByTestId('url').textContent).toBe('/settings/library');
    expect(sessionStorage.length).toBe(0);
  });
});

describe('LibraryTree — Tree memory on a new entry', () => {
  it('survives Back onto its entry, then starts clean on a new visit from Settings', async () => {
    renderTree();
    await loaded();
    fireEvent.click(screen.getByText(MOVIES));
    fireEvent.click(screen.getByText('Show 5 more'));
    fireEvent.change(searchBox(), { target: { value: 'film 1' } });
    press('Movies 30');
    await waitFor(() => expect(searchBox()).toHaveProperty('value', 'film 1'));

    await toTitleAndBack();
    await waitFor(() => expect(searchBox()).toHaveProperty('value', 'film 1'));
    expect(pressed('Movies 30')).toBe('true');

    press('history step back');
    await screen.findByText('the settings hub');
    press('open Manage library');
    await loaded();

    expect(searchBox()).toHaveProperty('value', '');
    expect(pressed('All 31')).toBe('true');
    expect(pressed('No details 1')).toBe('false');
    expect(rootExpanded(MOVIES)).toBe('false');
    expect(rootExpanded(SERIES)).toBe('false');
    expect(titlesDrawn()).toEqual([]);
  });
});

/**
 * 85 — Library tree, Phase 6: "Select and the Bulk bar" (issue #799).
 *
 * **Select** and its **Pick** join the Tree memory: Back finds Select on
 * and the same titles ticked; a new visit starts with Select off and
 * nothing picked.
 */
describe('LibraryTree — Tree memory keeps Select and its Pick', () => {
  const tick = (title: string) =>
    screen.getByRole('checkbox', { name: `Pick “${title}”` });

  const selection = () => screen.queryByRole('region', { name: 'Selection' });

  async function pickFilm02() {
    renderTree();
    await loaded();
    press('Select');
    fireEvent.click(screen.getByText(MOVIES));
    // 25 Title folders and the _Show 5 more_ row, also at level 2.
    await waitFor(() => expect(titlesDrawn()).toHaveLength(26));
    fireEvent.click(tick('Film 02'));
    await waitFor(() => expect(selection()).not.toBeNull());
  }

  it('finds Select on and the same titles picked on Back', async () => {
    await pickFilm02();

    await toTitleAndBack();

    await waitFor(() => expect(tick('Film 02')).toBeDefined());
    expect(pressed('Done')).toBe('true');
    expect(tick('Film 02').getAttribute('aria-checked')).toBe('true');
    expect(tick('Film 03').getAttribute('aria-checked')).toBe('false');
    expect(selection()?.textContent).toContain('1 title picked');
  });

  it('starts with Select off and nothing picked on a new visit', async () => {
    await pickFilm02();

    press('history step back');
    await screen.findByText('the settings hub');
    press('open Manage library');
    await loaded();

    expect(pressed('Select')).toBe('false');
    expect(screen.queryAllByRole('checkbox')).toEqual([]);
    expect(selection()).toBeNull();
  });
});
