import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { FoldersAndSync } from '../FoldersAndSync/FoldersAndSync';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { SyncProvider } from '@/App/SyncProvider/SyncProvider';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { fakeFolderBridge } from '@/test-support/fakeFolderBridge/fakeFolderBridge';
import {
  conflictResponse,
  createdResponse,
  noContentResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { heldFetch } from '@/test-support/heldFetch/heldFetch';
import { makeLibraryFolder } from '@/test-support/makeLibraryFolder/makeLibraryFolder';
import {
  shownText,
  visibleLabel,
} from '@/test-support/visibleLabel/visibleLabel';
import type { LibraryFolderView } from '@/types';

/**
 * 94, Library sync, Phase 10 (issue #922): the **Linked folders** card on the
 * **Loader timing**. _Add folder_, a row's ✕ and _Bring back_ lock at once,
 * say what they do only past 300ms, and once they have, hold it for 500ms: the
 * list as it now stands, or the refusal, waits it out. A row locks alone.
 */

const MOVIES: LibraryFolderView = {
  ...makeLibraryFolder({ id: 'f-movies', path: 'E:\\Movies', titleCount: 3 }),
  leftOut: 2,
};
const KIDS: LibraryFolderView = {
  ...makeLibraryFolder({ id: 'f-kids', path: 'D:\\Kids', titleCount: 1 }),
  leftOut: 0,
};
const SHOWS: LibraryFolderView = {
  ...makeLibraryFolder({ id: 'f-shows', path: 'D:\\Shows', titleCount: 0 }),
  leftOut: 0,
};
const INSIDE = 'That folder is already in your library folders.';
const IN_USE = '1 title plays from this folder.';

/** What the server lists: a test changes it as it answers the press. */
let listed: LibraryFolderView[] = [];

const { fetchMock, respond } = heldFetch((url, init) => {
  if ((init?.method ?? 'GET') !== 'GET') return undefined;
  if (url === '/api/library-folders') return okResponse(listed);
  return okResponse(null);
});

fakeFolderBridge();

beforeEach(() => {
  listed = [MOVIES, KIDS];
});

afterEach(() => {
  vi.useRealTimers();
});

/** The card with its list landed, on a faked clock from then on. */
async function landed() {
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <SyncProvider>
            <FoldersAndSync />
          </SyncProvider>
        </SnackbarProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
  await screen.findByText(KIDS.path);
  vi.useFakeTimers();
}

const button = (name: string | RegExp) =>
  screen.getByRole('button', { name }) as HTMLButtonElement;
const addButton = () => button(/^(Add folder|Adding…)$/);
const lockOf = (path: string) =>
  screen.getByText(path).closest('[aria-busy="true"]');

function pressAdd() {
  fireEvent.change(screen.getByRole('textbox', { name: 'Add a folder' }), {
    target: { value: SHOWS.path },
  });
  fireEvent.click(addButton());
}

describe('Linked folders: Add folder on the Loader timing', () => {
  it('locks at once with Browse…, and says nothing until 300ms', async () => {
    await landed();
    pressAdd();

    expect(addButton().getAttribute('aria-busy')).toBe('true');
    expect(button('Browse…').disabled).toBe(true);

    await advanceClock(299);
    expect(visibleLabel(addButton())).toBe('Add folder');

    await advanceClock(1);
    expect(visibleLabel(addButton())).toBe('Adding…');
    expect(addButton().querySelector('[aria-live="polite"]')?.textContent).toBe(
      'Adding…'
    );
  });

  it('draws the folder at once when the add takes under 300ms', async () => {
    await landed();
    pressAdd();

    await advanceClock(100);
    listed = [MOVIES, KIDS, SHOWS];
    await respond(createdResponse(SHOWS));
    await advanceClock(0);

    expect(screen.getByText(SHOWS.path)).toBeDefined();
    expect(addButton().getAttribute('aria-busy')).not.toBe('true');
  });

  it.each([
    ['the folder', SHOWS.path, () => createdResponse(SHOWS)],
    ['the refusal', INSIDE, () => conflictResponse(INSIDE)],
  ])('draws %s only once the 500ms are out', async (_name, words, answer) => {
    await landed();
    pressAdd();

    // Shown at 300ms, answered at 400ms: held to 800ms.
    await advanceClock(400);
    if (words === SHOWS.path) listed = [MOVIES, KIDS, SHOWS];
    await respond(answer());

    await advanceClock(399);
    expect(shownText(words)).toEqual([]);
    expect(button('Browse…').disabled).toBe(true);

    await advanceClock(1);
    expect(shownText(words)).toHaveLength(1);
    expect(button('Browse…').disabled).toBe(false);
  });
});

describe('Linked folders: a row on the Loader timing', () => {
  it('locks at once on its ✕, reads Removing… past 300ms, and goes after 500ms', async () => {
    await landed();
    fireEvent.click(button(`Remove ${KIDS.path}`));

    expect(lockOf(KIDS.path)?.hasAttribute('inert')).toBe(true);
    await advanceClock(299);
    expect(screen.queryByText('Removing…')).toBeNull();
    await advanceClock(1);
    expect(screen.getByRole('status', { name: 'Removing…' })).toBeDefined();

    await advanceClock(100);
    listed = [MOVIES];
    await respond(noContentResponse());
    await advanceClock(399);
    expect(screen.getByText(KIDS.path)).toBeDefined();
    expect(screen.getByText('Removing…')).toBeDefined();

    await advanceClock(1);
    expect(screen.queryByText(KIDS.path)).toBeNull();
  });

  it('keeps the videos left out until Bringing back… has had its 500ms', async () => {
    await landed();
    fireEvent.click(button('Bring back'));

    await advanceClock(400);
    expect(
      screen.getByRole('status', { name: 'Bringing back…' })
    ).toBeDefined();
    listed = [{ ...MOVIES, leftOut: 0 }, KIDS];
    await respond(noContentResponse());
    await advanceClock(399);
    expect(screen.getByText('2 videos left out')).toBeDefined();

    await advanceClock(1);
    expect(screen.queryByText('2 videos left out')).toBeNull();
    expect(screen.queryByText('Bringing back…')).toBeNull();
  });

  it('puts a refused remove back, its sentence under its own row', async () => {
    await landed();
    fireEvent.click(button(`Remove ${MOVIES.path}`));

    await advanceClock(400);
    await respond(conflictResponse(IN_USE));
    await advanceClock(399);
    expect(screen.queryByText(IN_USE)).toBeNull();

    await advanceClock(1);
    expect(lockOf(MOVIES.path)).toBeNull();
    const refusal = screen.getByRole('alert');
    expect(refusal.textContent).toBe(IN_USE);
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;
    const before = (a: Node, b: Node) =>
      (a.compareDocumentPosition(b) & follows) !== 0;
    expect(before(screen.getByText(MOVIES.path), refusal)).toBe(true);
    expect(before(refusal, screen.getByText(KIDS.path))).toBe(true);
  });

  it('leaves the other rows pressable while one works', async () => {
    await landed();
    fireEvent.click(button(`Remove ${KIDS.path}`));
    await advanceClock(300);

    expect(lockOf(MOVIES.path)).toBeNull();
    fireEvent.click(button(`Remove ${MOVIES.path}`));

    expect(
      fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE')
    ).toHaveLength(2);
    expect(lockOf(MOVIES.path)).not.toBeNull();
  });
});
