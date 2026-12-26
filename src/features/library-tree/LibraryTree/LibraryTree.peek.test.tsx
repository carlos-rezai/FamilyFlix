import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { LibraryTree } from './LibraryTree';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import type { LibraryTitle, LibraryTree as LibraryTreeRead } from '@/types';
import { theme } from '@/styles/theme';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { gutterAround } from '@/test-support/scrollerAround/scrollerAround';

/**
 * 85, Library tree, Phase 7 (issue #800): `<LibraryTree mode="peek">` is
 * read-only: a Library folder still opens onto its Title folders, but a Title
 * folder row has no chevron, no ⋯ menu and no tick, and does not open; its
 * press hands the title to the host's `onOpenTitle`. With a `height` the tree
 * scrolls within it.
 *
 * The wire is a stubbed `fetch` answering `GET /api/library-tree`.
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
  details: 'synced',
  libraryFolderId: 'f1',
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
});

const LIBRARY: LibraryTreeRead = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
  ],
  titles: [BLUEY, COCO, HEAT],
};

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>();
  fetchMock.mockImplementation(() => Promise.resolve(okResponse(LIBRARY)));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const onOpenTitle = vi.fn<(title: LibraryTitle) => void>();

beforeEach(() => {
  onOpenTitle.mockReset();
});

function renderPeek(height = 0) {
  return render(
    <MemoryRouter
      initialEntries={['/settings', '/settings/folders']}
      initialIndex={1}
    >
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <SnackbarProvider>
            <Routes>
              <Route
                path="/settings/folders"
                element={
                  <LibraryTree
                    mode="peek"
                    height={height}
                    onOpenTitle={onOpenTitle}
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

async function openRoot(path: string, title: string) {
  fireEvent.click(screen.getByText(path));
  await waitFor(() => expect(screen.queryByText(title)).not.toBeNull());
}

/** The row at `level` whose words hold `text`. */
const rowAt = (level: number, text: string): HTMLElement => {
  const row = screen
    .getAllByRole('treeitem')
    .find(
      (item) =>
        item.getAttribute('aria-level') === String(level) &&
        item.textContent?.includes(text) === true
    );
  if (row === undefined) {
    throw new Error(`No level-${level} row holds “${text}”`);
  }
  return row;
};

/** A row's chevron: the first glyph its press draws, hidden from AT. */
const chevronOf = (row: HTMLElement): HTMLElement => {
  const chevron = row.querySelector<HTMLElement>(
    'button > [aria-hidden="true"]'
  );
  if (chevron === null) {
    throw new Error('The row draws no glyph in its press');
  }
  return chevron;
};

/** The tree, or the nearest box around it, that holds a `max-height`. */
function scroller(): HTMLElement | null {
  let element: HTMLElement | null = screen.getByRole('tree');
  while (element !== null) {
    if (resolvedStyle(element)['max-height'] !== undefined) {
      return element;
    }
    element = element.parentElement;
  }
  return null;
}

describe('LibraryTree — peek', () => {
  it('still opens a Library folder onto its Title folders', async () => {
    renderPeek();
    await loaded();

    await openRoot(MOVIES, 'Heat');

    expect(rowAt(1, MOVIES).getAttribute('aria-expanded')).toBe('true');
    expect(visibleChevron(rowAt(1, MOVIES))).toBe(true);
  });

  it('draws a Title folder with no chevron, ⋯ menu or tick', async () => {
    renderPeek();
    await loaded();
    await openRoot(MOVIES, 'Heat');

    const heat = rowAt(2, 'Heat');
    expect(heat.hasAttribute('aria-expanded')).toBe(false);
    expect(visibleChevron(heat)).toBe(false);
    expect(screen.queryAllByRole('button', { name: /^More actions/ })).toEqual(
      []
    );
    expect(screen.queryAllByRole('checkbox')).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull();
  });

  it('hands a pressed movie to onOpenTitle, and opens nothing', async () => {
    renderPeek();
    await loaded();
    await openRoot(MOVIES, 'Heat');

    fireEvent.click(screen.getByText('Heat'));

    expect(onOpenTitle).toHaveBeenCalledTimes(1);
    expect(onOpenTitle.mock.calls[0][0]).toMatchObject({
      id: 'm1',
      kind: 'movie',
      title: 'Heat',
    });
    expect(rowAt(2, 'Heat').hasAttribute('aria-expanded')).toBe(false);
    expect(
      fetchMock.mock.calls.some(([input]) =>
        String(input).startsWith('/api/library-tree/')
      )
    ).toBe(false);
  });

  it('hands a pressed series to onOpenTitle', async () => {
    renderPeek();
    await loaded();
    await openRoot(SERIES, 'Bluey');

    fireEvent.click(screen.getByText('Bluey'));

    expect(onOpenTitle).toHaveBeenCalledTimes(1);
    expect(onOpenTitle.mock.calls[0][0]).toMatchObject({
      id: 's1',
      kind: 'series',
      title: 'Bluey',
    });
  });

  it('opens nothing on → from a Title folder, and reads no files', async () => {
    renderPeek();
    await loaded();
    await openRoot(MOVIES, 'Heat');

    const heat = rowAt(2, 'Heat');
    const press = heat.querySelector<HTMLElement>('button, [tabindex]');
    if (press === null) {
      throw new Error('The Heat row holds nothing to focus');
    }
    fireEvent.focus(press);
    fireEvent.keyDown(press, { key: 'ArrowRight' });
    await new Promise((settle) => setTimeout(settle, 50));

    expect(
      screen
        .getAllByRole('treeitem')
        .filter((item) => item.getAttribute('aria-level') === '3')
    ).toEqual([]);
    expect(
      fetchMock.mock.calls.some(([input]) =>
        String(input).startsWith('/api/library-tree/')
      )
    ).toBe(false);
  });

  it('scrolls within its height', async () => {
    renderPeek(460);
    await loaded();

    const box = scroller();
    expect(box).not.toBeNull();
    expect(resolvedStyle(box as HTMLElement)['max-height']).toBe('460px');
    expect(resolvedStyle(box as HTMLElement)['overflow-y']).toBe('auto');
  });

  it('keeps its gutter, so opening a folder moves no row sideways', async () => {
    renderPeek(460);
    await loaded();

    expect(gutterAround(scroller() as HTMLElement)).toBe('stable');
  });
});

/** Whether the row's chevron is painted. */
function visibleChevron(row: HTMLElement): boolean {
  return resolvedStyle(chevronOf(row)).visibility !== 'hidden';
}
