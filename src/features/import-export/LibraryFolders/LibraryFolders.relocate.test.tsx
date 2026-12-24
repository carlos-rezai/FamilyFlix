import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { LibraryFolders } from './LibraryFolders';
import type { LibraryFolder, LibraryFolderView } from '@/types';
import { theme } from '@/styles/theme';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import {
  createdResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeLibraryFolder } from '@/test-support/makeLibraryFolder/makeLibraryFolder';
import { withLibraryTree } from '@/test-support/withLibraryTree/withLibraryTree';

/**
 * 90, Drive handover, Phase 5: "The row redrawn in place" (issue #869).
 *
 * On the **Library folders page**, adding an **Unreachable** folder where it
 * now lies is a **Relocate**: its row is redrawn where it stands, with the new
 * path, its titles and its _N videos left out_, and no second row appears. A
 * new folder still goes to the end.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

const MOVIES: LibraryFolderView = {
  ...makeLibraryFolder({
    id: 'f-movies',
    path: 'E:\\Movies',
    titleCount: 12,
    reachable: false,
  }),
  leftOut: 3,
};

const KIDS: LibraryFolderView = {
  ...makeLibraryFolder({ id: 'f-kids', path: 'D:\\Kids', titleCount: 5 }),
  leftOut: 0,
};

/** The route's answer to a Relocate: no Left-out count in it. */
const MOVED: LibraryFolder = makeLibraryFolder({
  id: 'f-movies',
  path: 'H:\\Movies',
  titleCount: 12,
});

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>();
  vi.stubGlobal('fetch', withLibraryTree(fetchMock));
  let listed = [MOVIES, KIDS];
  fetchMock.mockImplementation((_input, init) => {
    if (init?.method !== 'POST') {
      return Promise.resolve(okResponse(listed));
    }
    const { path } = JSON.parse(String(init.body)) as { path: string };
    if (path === MOVED.path) {
      listed = listed.map((folder) =>
        folder.id === MOVED.id ? { ...folder, ...MOVED } : folder
      );
      return Promise.resolve(okResponse(MOVED));
    }
    const added = makeLibraryFolder({ id: 'f-new', path, scannedAt: null });
    listed = [...listed, { ...added, leftOut: 0 }];
    return Promise.resolve(createdResponse(added));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderList() {
  return render(
    <MemoryRouter>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <SnackbarProvider>
            <LibraryFolders />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

/** The listed paths, top to bottom, read off each row's ✕. */
const listedPaths = () =>
  screen
    .getAllByRole('button', { name: /^Remove / })
    .map((button) => button.getAttribute('aria-label')?.replace('Remove ', ''));

/** Type a path, press Add, and wait for its row. */
async function addFolder(path: string) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Folder path' }), {
    target: { value: path },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  await screen.findByText(path);
}

describe('LibraryFolders: an Unreachable folder added again where it is now', () => {
  it('redraws its row in place, with its titles and its videos left out', async () => {
    renderList();
    await screen.findByText('Can’t be reached right now');

    await addFolder('H:\\Movies');

    expect(listedPaths()).toEqual(['H:\\Movies', 'D:\\Kids']);
    expect(screen.getByText('12 titles')).toBeDefined();
    expect(screen.getByText('3 videos left out')).toBeDefined();
    expect(screen.queryByText('Can’t be reached right now')).toBeNull();
  });

  it('draws the next new folder last, no folder listed twice', async () => {
    renderList();
    await screen.findByText('Can’t be reached right now');

    await addFolder('H:\\Movies');
    await addFolder('G:\\Films');

    expect(listedPaths()).toEqual(['H:\\Movies', 'D:\\Kids', 'G:\\Films']);
  });
});
