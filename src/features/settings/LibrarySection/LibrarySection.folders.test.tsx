import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { LibrarySection } from './LibrarySection';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { SyncProvider } from '@/App/SyncProvider/SyncProvider';
import { theme } from '@/styles/theme';
import { animationOf } from '@/test-support/animationOf/animationOf';
import { fakeFolderBridge } from '@/test-support/fakeFolderBridge/fakeFolderBridge';
import {
  fakeFoldersApi,
  type FakeFoldersState,
} from '@/test-support/fakeFoldersApi/fakeFoldersApi';
import {
  fakeSyncApi,
  type FakeSyncState,
} from '@/test-support/fakeSyncApi/fakeSyncApi';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import {
  makeCurrentSync,
  makeFinishedSync,
} from '@/test-support/makeCurrentSync/makeCurrentSync';
import { makeLibraryFolder } from '@/test-support/makeLibraryFolder/makeLibraryFolder';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { visibleLabel } from '@/test-support/visibleLabel/visibleLabel';
import type { LibraryFolderView } from '@/types';

/**
 * 94, Library sync, Phase 10 (issue #921): the **Linked folders** card of
 * Settings → Library, from `feat.LibrarySettings.dc.html` and the handoff's
 * table of folder rows: each folder's line, the add that starts a sync, the
 * refusals, and _How to arrange your folders_.
 */

const folder = (
  overrides: Partial<LibraryFolderView> = {}
): LibraryFolderView => ({ ...makeLibraryFolder(), leftOut: 0, ...overrides });

const LIVE_POLL = { timeout: 3000 };

let folders: ReturnType<typeof fakeFoldersApi>;
let sync: ReturnType<typeof fakeSyncApi>;

afterEach(() => {
  vi.unstubAllGlobals();
});

function open(
  held: Partial<FakeFoldersState>,
  run: Partial<FakeSyncState> = {},
  entry = '/settings'
) {
  folders = fakeFoldersApi(held);
  sync = fakeSyncApi(run, {
    '/api/enrichment': { keySet: true, online: true },
  });
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
      (folders.answers(input) ? folders : sync).fetch(input, init)
    )
  );
  render(
    <MemoryRouter initialEntries={[entry]}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <SyncProvider>
            <Routes>
              <Route path="/settings" element={<LibrarySection />} />
              <Route path="/sync" element={<p>the run</p>} />
            </Routes>
            <LocationProbe />
          </SyncProvider>
        </SnackbarProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const field = () => screen.findByRole('textbox', { name: 'Add a folder' });
const press = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name }));

describe('Linked folders: each folder’s row', () => {
  it.each<[string, Partial<LibraryFolderView>]>([
    ['214 titles', { titleCount: 214 }],
    ['1 title', { titleCount: 1 }],
    ['Not synced yet', { scannedAt: null }],
    ['12 titles · not synced yet', { titleCount: 12, scannedAt: null }],
    ['Can’t be reached right now', { reachable: false, scannedAt: null }],
  ])('reads “%s”', async (line, held) => {
    open(
      { folders: [folder(held)] },
      { last: makeFinishedSync({ problems: [] }) }
    );

    expect(await screen.findByText('D:\\Movies')).toBeDefined();
    expect(screen.getByText(line)).toBeDefined();
    expect(screen.queryByText(/left out/)).toBeNull();
  });

  it('says there is none yet, and only once the list is read', async () => {
    open({});

    const none =
      'No folders yet. Add the folder that holds your movies and series.';
    expect(screen.queryByText(none)).toBeNull();
    expect(await screen.findByText(none)).toBeDefined();
  });

  it('counts the videos left out, until Bring back forgets them', async () => {
    open({ folders: [folder({ leftOut: 3 })] });

    expect(await screen.findByText('3 videos left out')).toBeDefined();
    await press('Bring back');

    await waitFor(() => expect(screen.queryByText(/left out/)).toBeNull());
    expect(folders.state.folders[0].leftOut).toBe(0);
  });

  it('reads Checking… while a sync reads it, then its titles', async () => {
    open(
      {
        folders: [
          folder({ scannedAt: null, leftOut: 2 }),
          folder({ id: 'other', path: 'E:\\Series', titleCount: 5 }),
        ],
      },
      { current: makeCurrentSync({ folderId: 'folder-1' }) }
    );

    const checking = await screen.findByText('Checking…');
    expect(screen.getByText('5 titles')).toBeDefined();
    for (const name of ['Remove D:\\Movies', 'Bring back']) {
      const control = screen.getByRole('button', { name, hidden: true });
      expect(
        control.matches(':disabled') || control.closest('[inert]') !== null
      ).toBe(true);
    }
    // The spinner stops with reduced motion; its words stay.
    const beside = checking.parentElement as HTMLElement;
    const turning = [...beside.querySelectorAll('*')].filter((element) =>
      /ffSpin|infinite/.test(animationOf(element))
    );
    expect(turning).toHaveLength(1);
    expect(
      resolvedStyle(turning[0], { reducedMotion: true })['animation']
    ).toBe('none');

    folders.state.folders = [folder({ titleCount: 3 })];
    sync.state.current = makeFinishedSync({ added: 3 });

    expect(
      await screen.findByText('3 titles', undefined, LIVE_POLL)
    ).toBeDefined();
    expect(screen.queryByText('Checking…')).toBeNull();
  });

  it('is read again when the window regains focus', async () => {
    open({ folders: [folder({ titleCount: 4 })] });
    await screen.findByText('4 titles');

    folders.state.folders = [folder({ titleCount: 4, reachable: false })];
    fireEvent.focus(window);

    expect(await screen.findByText('Can’t be reached right now')).toBeDefined();
  });
});

describe('Linked folders: adding one', () => {
  const bridge = fakeFolderBridge();

  it.each([
    ['Add folder', () => press('Add folder')],
    ['Enter', () => userEvent.keyboard('{Enter}')],
  ])('links the path typed on %s, and starts a sync', async (_name, add) => {
    open({}, { next: makeCurrentSync({ folderId: 'added-1' }) });
    expect(
      await screen.findByText('Adding a folder starts a sync.')
    ).toBeDefined();

    fireEvent.change(await field(), { target: { value: ' E:\\Movies ' } });
    (await field()).focus();
    await add();

    expect(await screen.findByText('E:\\Movies')).toBeDefined();
    expect(await screen.findByText('Checking…')).toBeDefined();
    expect(folders.adds()).toEqual(['E:\\Movies']);
    expect(sync.starts()).toEqual([{ source: 'folders' }]);
    expect(pathname()).toBe('/settings');
    expect(((await field()) as HTMLInputElement).value).toBe('');
  });

  it('links every folder browsed to, then starts one sync', async () => {
    open({}, { next: makeCurrentSync() });
    bridge.setPick(['D:\\Films', 'D:\\Shows']);

    await press('Browse…');

    await waitFor(() => expect(sync.starts()).toHaveLength(1));
    expect(folders.adds()).toEqual(['D:\\Films', 'D:\\Shows']);
    expect(screen.getByText('D:\\Shows')).toBeDefined();
  });

  it('links the other folders browsed to when one is refused, and says why', async () => {
    const error = 'That folder is already in your library folders.';
    open(
      { addRefusal: { status: 409, error, path: 'D:\\Films' } },
      { next: makeCurrentSync() }
    );
    bridge.setPick(['D:\\Films', 'D:\\Shows']);

    await press('Browse…');

    expect((await screen.findByRole('alert')).textContent).toBe(error);
    expect(screen.getByText('D:\\Shows')).toBeDefined();
    expect(screen.queryByText('D:\\Films')).toBeNull();
    await waitFor(() => expect(sync.starts()).toHaveLength(1));
  });

  it('starts nothing when Browse is cancelled', async () => {
    open({}, { next: makeCurrentSync() });

    await press('Browse…');

    await waitFor(() => expect(bridge.picks()).toBe(1));
    expect(folders.adds()).toEqual([]);
    expect(sync.starts()).toEqual([]);
  });

  it('re-points a folder added again under another letter, and syncs', async () => {
    open(
      {
        folders: [folder({ titleCount: 7, reachable: false })],
        relocates: 'folder-1',
      },
      { next: makeCurrentSync() }
    );

    fireEvent.change(await field(), { target: { value: 'F:\\Movies' } });
    await press('Add folder');

    expect(await screen.findByText('F:\\Movies')).toBeDefined();
    expect(screen.queryByText('D:\\Movies')).toBeNull();
    expect(screen.getByText('7 titles')).toBeDefined();
    await waitFor(() => expect(sync.starts()).toHaveLength(1));
  });

  it.each([
    ['', 400, 'Type a folder path, or press Browse.'],
    ['Movies', 400, 'Type the folder’s full path, starting with its drive.'],
    ['Q:\\Gone', 400, 'No folder at that path.'],
    [
      'E:\\Movies\\A',
      409,
      'That folder is inside E:\\Movies, which is already a library folder.',
    ],
  ])('draws why “%s” was refused, as an alert', async (path, status, error) => {
    open({ addRefusal: { status, error } });

    fireEvent.change(await field(), { target: { value: path } });
    await press('Add folder');

    expect((await screen.findByRole('alert')).textContent).toBe(error);
    expect(screen.queryByText('Adding a folder starts a sync.')).toBeNull();
    const input = (await field()) as HTMLInputElement;
    expect(input.value).toBe(path);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(sync.starts()).toEqual([]);
  });
});

describe('Linked folders: in a browser', () => {
  it('draws no Browse…, only the field and Add folder', async () => {
    open({});

    expect(
      await screen.findByRole('button', { name: 'Add folder' })
    ).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Browse…' })).toBeNull();
  });
});

describe('Linked folders: a refused add put right', () => {
  it('lets its sentence go as the path is typed again', async () => {
    const error = 'No folder at that path.';
    open({ addRefusal: { status: 400, error } });
    fireEvent.change(await field(), { target: { value: 'Q:\\Gone' } });
    await press('Add folder');
    await screen.findByRole('alert');

    fireEvent.change(await field(), { target: { value: 'Q:\\Films' } });

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Adding a folder starts a sync.')).toBeDefined();
  });
});

describe('Linked folders: removing one', () => {
  it('takes a folder no title plays from off the list', async () => {
    open({ folders: [folder()] });

    await press('Remove D:\\Movies');

    await waitFor(() => expect(screen.queryByText('D:\\Movies')).toBeNull());
    expect(folders.state.folders).toEqual([]);
  });

  it('refuses one with titles, and goes once they are deleted, its drive gone', async () => {
    const error =
      '12 titles play from this folder. Delete them first, then remove the folder.';
    open({
      folders: [folder({ titleCount: 12, reachable: false })],
      rowRefusal: { status: 409, error },
    });

    await press('Remove D:\\Movies');
    expect((await screen.findByRole('alert')).textContent).toBe(error);
    expect(screen.getByText('D:\\Movies')).toBeDefined();

    folders.state.rowRefusal = null;
    await press('Remove D:\\Movies');

    await waitFor(() => expect(screen.queryByText('D:\\Movies')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Linked folders: a row at work', () => {
  it.each([
    ['Remove D:\\Movies', 'Removing…'],
    ['Bring back', 'Bringing back…'],
  ])('says so politely after %s, and is locked', async (name, words) => {
    let release: () => void = () => undefined;
    const rowHold = new Promise<void>((resolve) => {
      release = resolve;
    });
    open({ folders: [folder({ leftOut: 2 })], rowHold });

    await press(name);

    const status = await screen.findByRole('status', { name: words });
    expect(status.closest('[aria-busy="true"]')?.hasAttribute('inert')).toBe(
      true
    );
    release();
    await waitFor(() => expect(screen.queryByText(words)).toBeNull());
  });
});

describe('Linked folders: while a run is live', () => {
  it.each([
    ['Add folder', 'A sync is running. Add the folder when it finishes.'],
    [
      'Remove D:\\Movies',
      'A sync is running. Remove the folder when it finishes.',
    ],
    ['Bring back', 'A sync is running. Bring them back when it finishes.'],
  ])('refuses %s in one sentence', async (name, error) => {
    const refusal = { status: 409, error };
    open(
      {
        folders: [folder({ leftOut: 2 })],
        addRefusal: refusal,
        rowRefusal: refusal,
      },
      { current: makeCurrentSync({ folderId: 'another' }) }
    );

    fireEvent.change(await field(), { target: { value: 'E:\\Movies' } });
    await press(name);

    expect((await screen.findByRole('alert')).textContent).toBe(error);
    expect(folders.state.folders).toEqual([folder({ leftOut: 2 })]);
    expect(sync.starts()).toEqual([]);
  });
});

describe('Linked folders: by keyboard, and from elsewhere', () => {
  fakeFolderBridge();

  it('reaches every control, each button with the focus ring', async () => {
    open({ folders: [folder({ leftOut: 1 })] });
    await field();

    const reached: (string | null)[] = [];
    await userEvent.tab();
    while (document.activeElement !== document.body) {
      const at = document.activeElement as HTMLElement;
      reached.push(at.getAttribute('aria-label') ?? visibleLabel(at));
      if (at.tagName === 'BUTTON') {
        expect(
          resolvedStyle(at, { focusVisible: true })['box-shadow']
        ).toContain('0 0 0 3px');
      }
      await userEvent.tab();
    }

    expect(reached).toEqual(
      expect.arrayContaining([
        'How to arrange your folders',
        'Bring back',
        'Remove D:\\Movies',
        'Browse…',
        'Add folder',
        'Sync library',
      ])
    );
  });

  it('opens How to arrange your folders, and gives focus back', async () => {
    open({});
    const name = 'How to arrange your folders';
    await press(name);

    const dialog = await screen.findByRole('dialog', { name });
    expect(
      within(dialog).getByText(
        /A video on its own, outside any title.s folder, is left where it is\. It needs its own folder\./
      )
    ).toBeDefined();
    expect(within(dialog).queryByText(/scan/i)).toBeNull();
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('button', { name }));
  });

  it('focuses the path field from /settings?add=folder', async () => {
    open({}, {}, '/settings?add=folder');

    const input = await field();
    await waitFor(() => expect(document.activeElement).toBe(input));
  });
});
