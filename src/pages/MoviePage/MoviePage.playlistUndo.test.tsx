import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import MoviePage from './MoviePage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { fakePlaylistsApi } from '@/test-support/fakePlaylistsApi/fakePlaylistsApi';
import { conflictResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import type { PlaylistItemRef } from '@/types';

/**
 * 89, Playlists, Phase 8 (issue #847): the **Undo notice** after an add or a
 * remove in the **Playlist button**'s menu, on the **Movie detail page**. It
 * puts the whole **Playlist** back, and any newer edit takes it off. The
 * presses themselves are `MoviePage.playlists.test.tsx`'s.
 */

const HEAT: PlaylistItemRef = { kind: 'movie', movieId: 'm1' };
const RONIN: PlaylistItemRef = { kind: 'movie', movieId: 'm2' };
const HARBOR: PlaylistItemRef = { kind: 'series', seriesId: 's1' };

const FRIDAY = makePlaylist({
  id: 'fri',
  name: 'Friday',
  items: [RONIN, HEAT, HARBOR],
  loop: true,
  cursor: { itemKey: 'movie:m1', episodeId: null },
  lastPlayedAt: '2026-12-04T20:00:00.000Z',
});
const SUNDAY = makePlaylist({
  id: 'sun',
  name: 'Sunday',
  items: [HARBOR, RONIN],
});

const ADDED = 'Added “Heat” to “Sunday”.';
const REMOVED = 'Removed “Heat” from “Friday”.';

let api: ReturnType<typeof fakePlaylistsApi>;

beforeEach(() => {
  api = fakePlaylistsApi([FRIDAY, SUNDAY], {
    '/api/movies/m1': makeMovie({ title: 'Heat' }),
  });
  vi.stubGlobal('fetch', vi.fn(api.fetch));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The page with its playlists read, the film in _Friday_ alone. */
async function loadPage() {
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/movie/m1']}>
        <SnackbarProvider>
          <Routes>
            <Route path="/movie/:id" element={<MoviePage />} />
          </Routes>
        </SnackbarProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
  await screen.findByRole('button', { name: 'In 1 playlist' });
}

const button = () =>
  screen.getByRole('button', { name: /^(Add to playlist|In \d+ playlists?)$/ });
const undos = () => screen.queryAllByRole('button', { name: 'Undo' });

/** Presses a playlist's row in the button's menu. */
async function press(name: string) {
  await userEvent.click(button());
  await userEvent.click(screen.getByRole('menuitemcheckbox', { name }));
}

/** The menu's playlists by name, each with whether it is ticked. */
async function ticks() {
  await userEvent.click(button());
  const rows = screen
    .getAllByRole('menuitemcheckbox')
    .map((row) => [row.textContent, row.getAttribute('aria-checked')]);
  await userEvent.keyboard('{Escape}');
  return rows;
}

const oneHeld = () => waitFor(() => expect(api.held).toHaveLength(1));

describe('MoviePage: Undo after a press on a playlist', () => {
  it('takes an added film out again', async () => {
    await loadPage();
    await press('Sunday');
    expect(await screen.findByText(ADDED)).toBeDefined();

    await userEvent.click(undos()[0]);

    await screen.findByRole('button', { name: 'In 1 playlist' });
    expect(await ticks()).toEqual([
      ['Friday', 'true'],
      ['Sunday', 'false'],
    ]);
    expect(api.restores).toEqual([SUNDAY]);
    expect(undos()).toEqual([]);
  });

  it('puts a removed film back, the order and the place with it', async () => {
    await loadPage();
    await press('Friday');
    expect(await screen.findByText(REMOVED)).toBeDefined();

    await userEvent.click(undos()[0]);

    await screen.findByRole('button', { name: 'In 1 playlist' });
    expect(await ticks()).toEqual([
      ['Friday', 'true'],
      ['Sunday', 'false'],
    ]);
    expect(api.restores).toEqual([FRIDAY]);
  });

  it.each([
    ['an add', 'Friday', REMOVED, 'Sunday', ADDED],
    ['a remove', 'Sunday', ADDED, 'Friday', REMOVED],
  ])(
    'is taken off at once by %s, whose own then stands',
    async (_, first, firstWords, second, secondWords) => {
      await loadPage();
      await press(first);
      await screen.findByText(firstWords);
      api.hold();

      await press(second);

      expect(undos()).toEqual([]);
      await waitFor(() => expect(screen.queryByText(firstWords)).toBeNull());
      await oneHeld();
      await api.acceptAll();
      expect(await screen.findByText(secondWords)).toBeDefined();
      expect(undos()).toHaveLength(1);
    }
  );

  it('is taken off by a playlist made, whose notice offers Open alone', async () => {
    await loadPage();
    await press('Sunday');
    await screen.findByText(ADDED);

    await userEvent.click(button());
    await userEvent.click(
      screen.getByRole('menuitem', { name: 'New playlist…' })
    );
    await userEvent.keyboard('Saturday{Enter}');

    expect(
      await screen.findByText('Added “Heat” to “Saturday”.')
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'Open' })).toBeDefined();
    expect(undos()).toEqual([]);
    await waitFor(() => expect(screen.queryByText(ADDED)).toBeNull());
  });

  it('is offered for the last of two quick presses alone', async () => {
    await loadPage();
    api.hold();
    await press('Sunday');
    await press('Friday');

    await oneHeld();
    await api.acceptAll();

    expect(await screen.findByText(REMOVED)).toBeDefined();
    expect(screen.queryByText(ADDED)).toBeNull();
    expect(undos()).toHaveLength(1);
  });

  it('is saved in its turn: a press after it waits for it', async () => {
    await loadPage();
    await press('Friday');
    await screen.findByText(REMOVED);
    api.hold();

    await userEvent.click(undos()[0]);
    await press('Sunday');

    await oneHeld();
    expect(api.held[0].to).toBe('PUT /api/playlists/fri');
    await api.acceptAll();
    await screen.findByRole('button', { name: 'In 2 playlists' });
    expect(api.saves[api.saves.length - 1]).toEqual({
      id: 'sun',
      items: [HARBOR, RONIN, HEAT],
    });
  });

  it('says nothing when refused, and leaves the ticks as stored', async () => {
    await loadPage();
    await press('Friday');
    await screen.findByText(REMOVED);
    api.hold();

    await userEvent.click(undos()[0]);
    await oneHeld();
    await api.held[0].refuse(
      conflictResponse('You already have a playlist called that.')
    );

    expect(await ticks()).toEqual([
      ['Friday', 'false'],
      ['Sunday', 'false'],
    ]);
    expect(screen.queryAllByRole('status')).toEqual([]);
    expect(screen.queryAllByRole('alert')).toEqual([]);
  });
});
