import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
 * 85 — Library tree, Phase 3: "keyboard, accessibility and Tree memory"
 * (issue #796).
 *
 * `<LibraryTree mode="manage">` by keyboard and screen reader: the tree is
 * one Tab stop with a roving focus, the row last focused holding it. ↓ / ↑
 * move among the visible rows, → opens a closed row or goes to its first
 * child, ← closes an open row or goes to its parent, Home / End go to the
 * first and last visible row, Enter and Space do the row's press, and Tab
 * leaves the tree. `role="tree"`, each row a `treeitem` at its
 * `aria-level`, `aria-expanded` on the rows that open: since phase 4
 * (issue #797) Title folders too.
 *
 * The wire is a stubbed `fetch` answering `GET /api/library-tree`.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

beforeEach(() => {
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
const MEDIA = 'C:\\FamilyFlix\\media';
const ADDED = 'Added in FamilyFlix';

const LIBRARY: LibraryTreeRead = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
    { id: null, path: MEDIA, reachable: true, scanned: true },
  ],
  titles: [
    makeLibrarySeries({ id: 's1', title: 'Bluey', libraryFolderId: 'f2' }),
    makeLibraryMovie({ id: 'm1', title: 'Coco', libraryFolderId: null }),
    makeLibraryMovie({ id: 'm2', title: 'Die Hard', libraryFolderId: 'f1' }),
    makeLibraryMovie({ id: 'm3', title: 'Heat', libraryFolderId: 'f1' }),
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

const tree = () =>
  screen.getByRole('tree', { name: 'Library folders and their titles' });

/** The `treeitem` whose words hold `text`. */
const row = (text: string): HTMLElement => {
  const found = screen
    .getAllByRole('treeitem')
    .find((item) => item.textContent?.includes(text) === true);
  if (found === undefined) {
    throw new Error(`no row holds ${text}`);
  }
  return found;
};

/** The words of the row holding the focus, or `null` outside the tree. */
const focusedRow = (): string | null => {
  const active = document.activeElement;
  if (active === null || !tree().contains(active)) {
    return null;
  }
  return active.closest('[role="treeitem"]')?.textContent ?? null;
};

const expectFocusOn = (text: string) =>
  expect(focusedRow() ?? '(focus outside the tree)').toContain(text);

/** Puts the focus on the toolbar's last control, just before the tree. */
const focusBeforeTree = () =>
  screen.getByRole('button', { name: 'Collapse all' }).focus();

/** Tabs from the toolbar into the tree: its first row takes the focus. */
async function tabIntoTree(user: ReturnType<typeof userEvent.setup>) {
  focusBeforeTree();
  await user.tab();
}

describe('LibraryTree — one Tab stop', () => {
  it('takes the focus on its first row from the toolbar, then leaves on the next Tab', async () => {
    const user = userEvent.setup();
    renderTree();
    await loaded();

    await tabIntoTree(user);
    expectFocusOn(MOVIES);

    await user.tab();
    expect(focusedRow()).toBeNull();
  });

  it('leaves every row but one out of the Tab order', async () => {
    const user = userEvent.setup();
    renderTree();
    await loaded();
    await user.click(screen.getByRole('button', { name: 'Expand folders' }));
    await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());

    const tabbable = Array.from(
      tree().querySelectorAll<HTMLElement>('button, [tabindex]')
    ).filter((element) => element.tabIndex >= 0);

    expect(tabbable).toHaveLength(1);
  });

  it('gives the focus back to the row it left on Shift+Tab', async () => {
    const user = userEvent.setup();
    renderTree();
    await loaded();

    await tabIntoTree(user);
    await user.keyboard('{ArrowDown}');
    expectFocusOn(SERIES);

    await user.tab({ shift: true });
    expect(focusedRow()).toBeNull();
    await user.tab();

    expectFocusOn(SERIES);
  });
});

describe('LibraryTree — the arrow keys', () => {
  it('moves down and up among the visible rows', async () => {
    const user = userEvent.setup();
    renderTree();
    await loaded();
    await tabIntoTree(user);

    await user.keyboard('{ArrowDown}');
    expectFocusOn(SERIES);
    await user.keyboard('{ArrowDown}');
    expectFocusOn(ADDED);
    await user.keyboard('{ArrowDown}');
    expectFocusOn(ADDED);
    await user.keyboard('{ArrowUp}');
    expectFocusOn(SERIES);
  });

  it('opens a closed root on →, then goes to its first child', async () => {
    const user = userEvent.setup();
    renderTree();
    await loaded();
    await tabIntoTree(user);
    await user.keyboard('{ArrowDown}');

    await user.keyboard('{ArrowRight}');
    await waitFor(() =>
      expect(row(SERIES).getAttribute('aria-expanded')).toBe('true')
    );
    expectFocusOn(SERIES);

    await user.keyboard('{ArrowRight}');
    expectFocusOn('Bluey');
  });

  it('goes to the parent on ←, then closes it', async () => {
    const user = userEvent.setup();
    renderTree();
    await loaded();
    await tabIntoTree(user);
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expectFocusOn('Heat');

    await user.keyboard('{ArrowLeft}');
    expectFocusOn(MOVIES);

    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(screen.queryByText('Heat')).toBeNull());
    expect(row(MOVIES).getAttribute('aria-expanded')).toBe('false');
    expectFocusOn(MOVIES);
  });

  it('goes to the last visible row on End and the first on Home', async () => {
    const user = userEvent.setup();
    renderTree();
    await loaded();
    await tabIntoTree(user);
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());
    await user.keyboard('{ArrowDown}');

    await user.keyboard('{End}');
    expectFocusOn(ADDED);

    await user.keyboard('{Home}');
    expectFocusOn(MOVIES);
  });
});

describe('LibraryTree — Enter and Space', () => {
  it('opens the focused row on Enter and closes it on Space', async () => {
    const user = userEvent.setup();
    renderTree();
    await loaded();
    await tabIntoTree(user);
    await user.keyboard('{ArrowDown}');
    expectFocusOn(SERIES);

    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByText('Bluey')).not.toBeNull());
    expect(row(SERIES).getAttribute('aria-expanded')).toBe('true');

    await user.keyboard(' ');
    await waitFor(() => expect(screen.queryByText('Bluey')).toBeNull());
    expect(row(SERIES).getAttribute('aria-expanded')).toBe('false');
    expectFocusOn(SERIES);
  });
});

describe('LibraryTree — roles, levels and expanded states', () => {
  it('draws a tree of treeitems, each at its level, aria-expanded on the rows that open as the keys open them', async () => {
    const user = userEvent.setup();
    renderTree();
    await loaded();
    await tabIntoTree(user);

    await user.keyboard('{End}{ArrowRight}{Home}{ArrowRight}');
    await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());
    await user.keyboard('{End}{ArrowUp}{ArrowUp}{ArrowRight}');
    await waitFor(() => expect(screen.queryByText('Bluey')).not.toBeNull());

    const rows = screen.getAllByRole('treeitem').map((item) => ({
      level: item.getAttribute('aria-level'),
      expanded: item.getAttribute('aria-expanded'),
    }));

    expect(tree().getAttribute('role')).toBe('tree');
    expect(rows).toEqual([
      { level: '1', expanded: 'true' },
      { level: '2', expanded: 'false' },
      { level: '2', expanded: 'false' },
      { level: '1', expanded: 'true' },
      { level: '2', expanded: 'false' },
      { level: '1', expanded: 'true' },
      { level: '2', expanded: 'false' },
    ]);
  });

  it('holds the focus on a treeitem’s own control as the keys move it', async () => {
    const user = userEvent.setup();
    renderTree();
    await loaded();
    await tabIntoTree(user);
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());

    await user.keyboard('{ArrowDown}');

    const active = document.activeElement;
    expect(active?.closest('[role="treeitem"]')).toBe(row('Die Hard'));
    expect(
      active?.closest('[role="treeitem"]')?.getAttribute('aria-level')
    ).toBe('2');
  });
});
