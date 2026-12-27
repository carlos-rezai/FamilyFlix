import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { BackupModal } from './BackupModal';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { theme } from '@/styles/theme';
import type {
  BackupResult,
  BackupSummary,
  LibraryTree,
  StartBackup,
} from '@/types';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import {
  createdResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { gutterAround } from '@/test-support/scrollerAround/scrollerAround';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 85, Library tree, Phase 9 (issue #802): the **Backup dialog** gains _What to
 * back up_ between _Folder name_ and _Include_: _The whole library_ / _Choose
 * titles…_ as two `ChoiceCard`s, the whole library chosen on open. _Choose
 * titles…_ opens `<LibraryTree mode="pick">` under the cards, scrolling within
 * 300px, its toolbar wrapping as drawn. The dialog is 640px wide and scrolls.
 * While picking, the label row reads _N titles_ of the **Pick** and the button
 * _Back up N titles_, and the backup posts the Pick as `StartBackup.pick`; the
 * whole library posts none.
 *
 * The dialog owns `useBackup` and holds the Pick; `fetch` is stubbed by
 * url: the **Backup summary**, the tree's read and the backup's `POST`.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

const NAME = 'familyflix-collection_08-10-2026';
const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

const SUMMARY: BackupSummary = {
  movieCount: 3,
  seriesCount: 1,
  episodeCount: 8,
  defaultDestination: 'E:\\Backups',
  defaultName: NAME,
};

const WRITTEN: BackupResult = {
  folder: `E:\\Backups\\${NAME}`,
  movieCount: 2,
  seriesCount: 0,
};

const LIBRARY: LibraryTree = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
  ],
  titles: [
    makeLibrarySeries({ id: 's1', title: 'Bluey', libraryFolderId: 'f2' }),
    makeLibraryMovie({ id: 'm2', title: 'Coco', libraryFolderId: 'f1' }),
    makeLibraryMovie({ id: 'm1', title: 'Heat', libraryFolderId: 'f1' }),
  ],
};

/** Ticks both films in D:\Movies. */
const MOVIES_TICK = 'Pick all 2 titles in D:\\Movies';

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>((input, init) => {
    if (init?.method === 'POST') {
      return Promise.resolve(createdResponse(WRITTEN));
    }
    return Promise.resolve(
      okResponse(String(input).includes('library-tree') ? LIBRARY : SUMMARY)
    );
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderDialog() {
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <SnackbarProvider>
            <BackupModal open onClose={() => undefined} />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const dialog = () => screen.getByRole('dialog');
const whatGroup = () =>
  within(dialog()).getByRole('radiogroup', { name: 'What to back up' });
const wholeCard = () =>
  within(whatGroup()).getByRole('radio', { name: /^The whole library/ });
const chooseCard = () =>
  within(whatGroup()).getByRole('radio', { name: /^Choose titles…/ });
const folderName = () =>
  within(dialog()).getByRole('textbox', { name: 'Folder name' });
/** The _Folder name_ label row: the heading and its count. */
const labelRow = () =>
  within(dialog()).getByText('Folder name').parentElement as HTMLElement;

/** Whether `a` comes before `b` in the document. */
const before = (a: Node, b: Node) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

/** The summary landed: Folder name holds the Backup name. */
const summaryLanded = () =>
  waitFor(() => expect((folderName() as HTMLInputElement).value).toBe(NAME));

/** _Choose titles…_ pressed and the tree's read landed. */
async function choose() {
  await summaryLanded();
  fireEvent.click(chooseCard());
  await waitFor(() => expect(screen.queryByText(MOVIES)).not.toBeNull());
}

/** The first `POST /api/backup`'s body. */
async function postedBody(): Promise<StartBackup> {
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')
    ).toBe(true)
  );
  const [, init] =
    fetchMock.mock.calls.find(([, call]) => call?.method === 'POST') ?? [];
  return JSON.parse(String(init?.body)) as StartBackup;
}

/** The nearest box around `element`, itself included, holding `property`. */
function holding(element: HTMLElement, property: string): HTMLElement | null {
  let box: HTMLElement | null = element;
  while (box !== null) {
    if (resolvedStyle(box)[property] !== undefined) {
      return box;
    }
    box = box.parentElement;
  }
  return null;
}

describe('BackupModal — What to back up', () => {
  it('draws What to back up between Folder name and Include', async () => {
    renderDialog();
    await summaryLanded();

    const label = within(dialog()).getByText('What to back up');
    expect(before(folderName(), label)).toBe(true);
    expect(before(label, within(dialog()).getByText('Include'))).toBe(true);
  });

  it('offers The whole library and Choose titles…, the whole library checked, no tree drawn', () => {
    renderDialog();

    expect(
      within(whatGroup())
        .getAllByRole('radio')
        .map((card) => card.textContent)
    ).toEqual([
      expect.stringContaining('The whole library'),
      expect.stringContaining('Choose titles…'),
    ]);
    expect(wholeCard().getAttribute('aria-checked')).toBe('true');
    expect(chooseCard().getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByRole('tree')).toBeNull();
  });
});

describe('BackupModal — Choose titles…', () => {
  it('checks Choose titles… and opens the tree in pick mode', async () => {
    renderDialog();
    await choose();

    expect(chooseCard().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('tree').getAttribute('data-mode')).toBe('pick');
  });

  it('scrolls the tree within 300px', async () => {
    renderDialog();
    await choose();

    const box = holding(screen.getByRole('tree'), 'max-height');
    expect(box).not.toBeNull();
    expect(resolvedStyle(box as HTMLElement)['max-height']).toBe('300px');
    expect(resolvedStyle(box as HTMLElement)['overflow-y']).toBe('auto');
    // Its gutter is kept, so opening a folder moves no row sideways.
    expect(gutterAround(box as HTMLElement)).toBe('stable');
  });

  it('wraps the tree’s toolbar, so the search can take its own line', async () => {
    renderDialog();
    await choose();

    const row = holding(
      within(dialog()).getByPlaceholderText('Search titles'),
      'flex-wrap'
    );
    expect(row).not.toBeNull();
    expect(resolvedStyle(row as HTMLElement)['flex-wrap']).toBe('wrap');
  });

  it('closes the tree when the whole library is chosen again', async () => {
    renderDialog();
    await choose();

    fireEvent.click(wholeCard());

    expect(screen.queryByRole('tree')).toBeNull();
  });
});

describe('BackupModal — the 640px dialog', () => {
  it('is 640px wide and scrolls', () => {
    renderDialog();

    expect(resolvedStyle(dialog()).width).toBe('640px');
    expect(resolvedStyle(dialog())['overflow-y']).toBe('auto');
  });
});

describe('BackupModal — backing up a Pick', () => {
  it('counts the Pick as N titles in the label row', async () => {
    renderDialog();
    await choose();

    fireEvent.click(screen.getByRole('checkbox', { name: MOVIES_TICK }));

    await waitFor(() => expect(labelRow().textContent).toContain('2 titles'));
    expect(labelRow().textContent).not.toContain('4 titles');
  });

  it('reads Back up N titles', async () => {
    renderDialog();
    await choose();

    fireEvent.click(screen.getByRole('checkbox', { name: MOVIES_TICK }));

    expect(
      await within(dialog()).findByRole('button', { name: 'Back up 2 titles' })
    ).toBeDefined();
    expect(
      within(dialog()).queryByRole('button', { name: 'Back up library' })
    ).toBeNull();
  });

  it('posts the Pick with the backup', async () => {
    renderDialog();
    await choose();
    fireEvent.click(screen.getByRole('checkbox', { name: MOVIES_TICK }));

    fireEvent.click(
      await within(dialog()).findByRole('button', { name: 'Back up 2 titles' })
    );

    const body = await postedBody();
    expect({
      movieIds: [...(body.pick?.movieIds ?? [])].sort(),
      seriesIds: body.pick?.seriesIds,
    }).toEqual({ movieIds: ['m1', 'm2'], seriesIds: [] });
  });

  it('posts no pick once the whole library is chosen again', async () => {
    renderDialog();
    await choose();
    fireEvent.click(screen.getByRole('checkbox', { name: MOVIES_TICK }));
    await within(dialog()).findByRole('button', { name: 'Back up 2 titles' });
    fireEvent.click(wholeCard());

    expect(labelRow().textContent).toContain('4 titles');
    fireEvent.click(
      within(dialog()).getByRole('button', { name: 'Back up library' })
    );

    const body = await postedBody();
    expect('pick' in body).toBe(false);
  });
});
