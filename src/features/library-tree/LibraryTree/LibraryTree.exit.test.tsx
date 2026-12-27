import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { LibraryTree } from './LibraryTree';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { EXIT_MS } from '@/hooks/useExit/useExit';
import type { LibraryTree as LibraryTreeRead } from '@/types';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { makeLibraryMovie } from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 93, Motion, Phase 6 (issue #904): the tree's **Clear dialog** and **Delete
 * dialog** leave with the title they were about, though the tree has already
 * let it go. The wire is a stubbed `fetch`; the clock is faked, so an **Exit**
 * can be looked at while it runs.
 */

const MOVIES = 'D:\\Movies';

const HEAT = makeLibraryMovie({
  id: 'm1',
  title: 'Heat',
  details: 'matched',
  libraryFolderId: 'f1',
  path: 'D:\\Movies\\Heat (1995)',
});
const COCO = makeLibraryMovie({
  id: 'm2',
  title: 'Coco',
  details: 'matched',
  libraryFolderId: 'f1',
  path: 'D:\\Movies\\Coco (2017)',
});

const treeOf = (titles: LibraryTreeRead['titles']): LibraryTreeRead => ({
  folders: [{ id: 'f1', path: MOVIES, reachable: true, scanned: true }],
  titles,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'fetch',
    vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
      Promise.resolve(
        okResponse(treeOf(init?.method === 'POST' ? [COCO] : [COCO, HEAT]))
      )
    )
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openTree() {
  render(
    <MemoryRouter>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <SnackbarProvider>
            <LibraryTree mode="manage" />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
  await advanceClock(0);
  fireEvent.click(screen.getByText(MOVIES));
  await advanceClock(0);
}

async function ask(title: string, action: string) {
  fireEvent.click(
    screen.getByRole('button', { name: `More actions for “${title}”` })
  );
  fireEvent.click(screen.getByRole('menuitem', { name: action }));
  await advanceClock(0);
}

async function press(name: string) {
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name })
  );
  await advanceClock(0);
}

/** What each dialog drawn says, a leaving one among them. */
const drawn = () =>
  Array.from(
    document.querySelectorAll('[role="dialog"]'),
    (card) => card.textContent ?? ''
  );

describe('LibraryTree: its dialogs leave with their title', () => {
  it.each([
    ['Delete…', 'Delete movie', 'Delete “Heat”?', '“Heat” was deleted.'],
    [
      'Clear details',
      'Clear details',
      'Clear details?',
      'Details cleared for “Heat”.',
    ],
  ])(
    '%s that lands: told at once, its words kept to the end',
    async (action, confirm, heading, notice) => {
      await openTree();
      await ask('Heat', action);

      await press(confirm);

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.getByText(notice)).toBeDefined();
      expect(drawn()).toHaveLength(1);
      expect(drawn()[0]).toContain(heading);
      expect(drawn()[0]).toContain(HEAT.path);

      await advanceClock(EXIT_MS);
      expect(drawn()).toEqual([]);
    }
  );

  it.each(['Delete…', 'Clear details'])(
    '%s cancelled: its words kept to the end',
    async (action) => {
      await openTree();
      await ask('Heat', action);

      await press('Cancel');

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(drawn()).toHaveLength(1);
      expect(drawn()[0]).toContain(HEAT.path);

      await advanceClock(EXIT_MS);
      expect(drawn()).toEqual([]);
    }
  );

  it.each(['Delete…', 'Clear details'])(
    '%s asked of another title meanwhile: that title’s alone',
    async (action) => {
      await openTree();
      await ask('Heat', action);
      await press('Cancel');
      expect(drawn()).toHaveLength(1);

      await ask('Coco', action);

      expect(drawn()).toHaveLength(1);
      expect(drawn()[0]).toContain(COCO.path);
      expect(drawn()[0]).not.toContain(HEAT.path);

      await advanceClock(EXIT_MS);
      expect(screen.getByRole('dialog').textContent).toContain(COCO.path);
    }
  );
});
