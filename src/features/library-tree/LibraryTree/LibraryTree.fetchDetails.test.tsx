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

import { LibraryTree } from './LibraryTree';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import type { LibraryTree as LibraryTreeRead } from '@/types';
import { theme } from '@/styles/theme';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { makeLibraryMovie } from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';

/**
 * 94, Library sync, Phase 17 (issue #929): the **Library tree** calls TMDB's
 * work **Fetch details**, in a row's ⋯, the **Bulk bar**, the **Details
 * state**'s words and the **Clear dialog**, as `feat.LibraryTree.dc.html` has
 * them. Where each press goes is `ManageLibrary`'s own suites'.
 */

const MOVIES = 'D:\\Movies';

const LIBRARY: LibraryTreeRead = {
  folders: [{ id: 'f1', path: MOVIES, reachable: true, scanned: true }],
  titles: ['Coco', 'Heat'].map((title) => {
    // Matched on TMDB, whatever the wire calls that state.
    const matched = { details: 'matched' } as const;
    return makeLibraryMovie({
      id: title,
      title,
      libraryFolderId: 'f1',
      ...matched,
    });
  }),
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(okResponse(LIBRARY)))
  );
});

afterEach(() => {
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
  fireEvent.click(await screen.findByText(MOVIES));
  await screen.findByText('Heat');
}

const openMenu = () =>
  fireEvent.click(
    screen.getByRole('button', { name: 'More actions for “Heat”' })
  );

describe('LibraryTree: Fetch details, by its one name', () => {
  it('is in a title’s menu, with its hint', async () => {
    await openTree();

    openMenu();

    const item = screen.getByRole('menuitem', { name: 'Fetch details' });
    const hint = document.getElementById(
      item.getAttribute('aria-describedby') ?? ''
    );
    expect(hint?.textContent).toBe('Get details and artwork from TMDB again');
    expect(screen.queryByRole('menuitem', { name: /sync/i })).toBeNull();
  });

  it('is on the bulk bar, reached with the focus ring', async () => {
    await openTree();
    fireEvent.click(screen.getByRole('button', { name: 'Select' }));

    fireEvent.click(screen.getByRole('checkbox', { name: 'Pick “Heat”' }));

    const bar = await screen.findByRole('region', { name: 'Selection' });
    const press = within(bar).getByRole('button', { name: 'Fetch details' });
    press.focus();
    expect(document.activeElement).toBe(press);
    expect(
      resolvedStyle(press, { focusVisible: true })['box-shadow']
    ).toContain('0 0 0 3px');
    expect(within(bar).queryByRole('button', { name: /sync/i })).toBeNull();
  });

  it('names a matched title’s dot Details from TMDB', async () => {
    await openTree();

    expect(document.body.innerHTML).toContain('Details from TMDB');
    expect(document.body.innerHTML).not.toContain('Synced with TMDB');
  });

  it('is the way back that Clear details names, for one title and several', async () => {
    await openTree();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Clear details' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain(
      'The movie stays in your library under its title, with no details, until you edit it or fetch its details.'
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Select' }));
    for (const title of ['Coco', 'Heat']) {
      fireEvent.click(
        screen.getByRole('checkbox', { name: `Pick “${title}”` })
      );
    }
    const bar = await screen.findByRole('region', { name: 'Selection' });
    fireEvent.click(within(bar).getByRole('button', { name: 'Clear details' }));

    expect((await screen.findByRole('dialog')).textContent).toContain(
      'They stay in your library under their titles, with no details, until you edit them or fetch their details.'
    );
  });
});
