import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlaylistPage from './PlaylistPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { PlaylistGrid } from '@/features/playlists/PlaylistGrid/PlaylistGrid';
import { theme } from '@/styles/theme';
import { fakePlaylistsApi } from '@/test-support/fakePlaylistsApi/fakePlaylistsApi';
import {
  LocationProbe,
  navigationType,
  pathname,
  url,
} from '@/test-support/LocationProbe/LocationProbe';
import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import type { PlaylistItemRef } from '@/types';

/**
 * 89, Playlists, Phase 9 (issue #849): _Delete playlist_ in the **Playlist
 * page**'s ⋯. It asks first, waits its turn behind an edit still saving, then
 * replaces the page with the Playlists tab, which raises the **Undo notice**.
 * What Back and a reload do then is `App.playlistDelete.test.tsx`'s.
 */

const BODY =
  'The playlist is deleted. The titles in it stay in your library and keep their watch history.';

const HEAT: PlaylistItemRef = { kind: 'movie', movieId: 'm1' };
const RONIN: PlaylistItemRef = { kind: 'movie', movieId: 'm2' };

const SUNDAY = makePlaylist({
  id: 'sun',
  name: 'Sunday',
  createdAt: '2026-12-01T20:00:00.000Z',
});
const FRIDAY = makePlaylist({
  id: 'fri',
  name: 'Friday',
  items: [RONIN, HEAT],
  cursor: { itemKey: 'movie:m2', episodeId: null },
  lastPlayedAt: '2026-12-04T20:00:00.000Z',
  createdAt: '2026-12-02T20:00:00.000Z',
});
const CHRISTMAS = makePlaylist({
  id: 'xmas',
  name: 'Christmas',
  createdAt: '2026-12-03T20:00:00.000Z',
});

let api: ReturnType<typeof fakePlaylistsApi>;

beforeEach(() => {
  api = fakePlaylistsApi(
    [SUNDAY, FRIDAY, CHRISTMAS],
    {},
    { 'movie:m1': { title: 'Heat' }, 'movie:m2': { title: 'Ronin' } }
  );
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
      api.fetch(input, init)
    )
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function openFriday() {
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/playlist/fri']}>
        <LocationProbe />
        <SnackbarProvider>
          <Routes>
            <Route path="/" element={<PlaylistGrid />} />
            <Route path="/playlist/:id" element={<PlaylistPage />} />
          </Routes>
        </SnackbarProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
  await screen.findByRole('heading', { level: 1, name: 'Friday' });
}

const more = () =>
  screen.getByRole('button', { name: 'More for this playlist' });
const dialog = () => screen.queryByRole('alertdialog');
const undos = () => screen.queryAllByRole('button', { name: 'Undo' });
/** The names on the tab's cards, in order. */
const cards = () =>
  screen
    .queryAllByRole('button', { name: /^Playlist “/ })
    .map((card) => /“(.*)”/.exec(card.getAttribute('aria-label') ?? '')?.[1]);

/** Opens the dialog from the page's ⋯. */
async function askDelete() {
  await userEvent.click(more());
  await userEvent.click(
    screen.getByRole('menuitem', { name: 'Delete playlist' })
  );
}

/** Asks to delete the playlist, and confirms it. */
async function deleteFriday() {
  await askDelete();
  await userEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: 'Delete',
    })
  );
}

describe('PlaylistPage: Delete playlist asks first', () => {
  it('is in the ⋯ after Rename', async () => {
    await openFriday();

    await userEvent.click(more());

    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent)
    ).toEqual(['Rename', 'Delete playlist']);
  });

  it('names the playlist and says its titles stay; a stray Enter deletes nothing', async () => {
    await openFriday();
    const user = userEvent.setup();
    more().focus();

    await user.keyboard('{Enter}{ArrowDown}{Enter}');

    const card = screen.getByRole('alertdialog', { name: 'Delete “Friday”?' });
    expect(within(card).getByText(BODY)).toBeDefined();
    expect(document.activeElement).toBe(card);
    await user.keyboard('{Enter}');
    expect(dialog()).not.toBeNull();
    expect(api.deletes).toEqual([]);
    expect(pathname()).toBe('/playlist/fri');
  });

  it.each<[string, () => Promise<void>]>([
    [
      'Cancel',
      () => userEvent.click(screen.getByRole('button', { name: 'Cancel' })),
    ],
    ['Escape', async () => void (await userEvent.keyboard('{Escape}'))],
  ])('deletes nothing on %s, back on the ⋯', async (_, leave) => {
    await openFriday();
    await askDelete();

    await leave();

    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(more());
    expect(api.deletes).toEqual([]);
    expect(pathname()).toBe('/playlist/fri');
  });
});

describe('PlaylistPage: a delete', () => {
  it('replaces the page with the tab, which says so with Undo', async () => {
    await openFriday();

    await deleteFriday();

    expect(await screen.findByText('Deleted “Friday”.')).toBeDefined();
    expect(undos()).toHaveLength(1);
    await waitFor(() => expect(cards()).toEqual(['Sunday', 'Christmas']));
    expect(url()).toBe('/?tab=playlists');
    expect(navigationType()).toBe('REPLACE');
    expect(api.deletes).toEqual(['fri']);
  });

  it('is made again by the tab’s Undo, whole and in its old spot', async () => {
    await openFriday();
    await deleteFriday();

    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(cards()).toEqual(['Sunday', 'Friday', 'Christmas'])
    );
    expect(api.stored('fri')).toEqual(FRIDAY);
    expect(url()).toBe('/?tab=playlists');
    expect(undos()).toEqual([]);
  });

  it('waits for an edit still saving, which Undo then keeps', async () => {
    await openFriday();
    api.hold();
    await userEvent.click(screen.getByRole('button', { name: 'Loop' }));

    await deleteFriday();

    await waitFor(() => expect(api.held).toHaveLength(1));
    expect(api.held[0].to).toBe('POST /api/playlists/fri/loop');
    await api.held[0].accept();
    await waitFor(() =>
      expect(api.held.map(({ to }) => to)).toEqual([
        'DELETE /api/playlists/fri',
      ])
    );
    await api.acceptAll();
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(api.stored('fri')).toEqual({ ...FRIDAY, loop: true });
  });

  it('takes a standing Undo off at once, and its own then stands alone', async () => {
    await openFriday();
    await userEvent.click(
      screen.getByRole('button', { name: 'More for Heat' })
    );
    await userEvent.click(
      screen.getByRole('menuitem', { name: 'Remove from playlist' })
    );
    await screen.findByText('Removed “Heat” from “Friday”.');
    api.hold();

    await deleteFriday();

    expect(undos()).toEqual([]);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(await screen.findByText('Deleted “Friday”.')).toBeDefined();
    expect(undos()).toHaveLength(1);
    await userEvent.click(undos()[0]);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(api.stored('fri')?.items).toEqual([RONIN]);
  });

  it('that is refused leaves the page as it was, and offers no Undo', async () => {
    await openFriday();
    api.hold();
    await deleteFriday();
    await waitFor(() => expect(api.held).toHaveLength(1));

    await api.held[0].refuse();

    expect(pathname()).toBe('/playlist/fri');
    expect(
      screen.getByRole('heading', { level: 1, hidden: true }).textContent
    ).toBe('Friday');
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(2);
    expect(undos()).toEqual([]);
  });
});
