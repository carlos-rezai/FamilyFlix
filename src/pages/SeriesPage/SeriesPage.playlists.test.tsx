import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import SeriesPage from './SeriesPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import { fakePlaylistsApi } from '@/test-support/fakePlaylistsApi/fakePlaylistsApi';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import { makeSeriesDetail } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import type { PlaylistItemRef } from '@/types';

/**
 * 89, Playlists, Phase 4 (issue #841): the round **Playlist button** on the
 * **Series page**, for the whole show. A playlist holding only one of its
 * seasons doesn't tick it. The presses themselves are
 * `MoviePage.playlists.test.tsx`'s. Phase 8 (issue #847): an add and a remove
 * raise an **Undo notice**.
 */

const HARBOR: PlaylistItemRef = { kind: 'series', seriesId: 'harbor' };
const SEASON_2: PlaylistItemRef = {
  kind: 'season',
  seriesId: 'harbor',
  season: 2,
};
const HEAT: PlaylistItemRef = { kind: 'movie', movieId: 'm1' };

const PLAYLISTS = [
  makePlaylist({ id: 'fri', name: 'Friday', items: [SEASON_2, HARBOR] }),
  makePlaylist({ id: 'sun', name: 'Sunday', items: [SEASON_2, HEAT] }),
];

let api: ReturnType<typeof fakePlaylistsApi>;

beforeEach(() => {
  api = fakePlaylistsApi(PLAYLISTS, {
    '/api/series/harbor': makeSeriesDetail([['unwatched'], ['unwatched']]),
  });
  vi.stubGlobal('fetch', vi.fn(api.fetch));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The page with its playlists read, the show itself in _Friday_ alone. */
async function loadPage() {
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/series/harbor']}>
        <LocationProbe />
        <SnackbarProvider>
          <Routes>
            <Route path="/series/:id" element={<SeriesPage />} />
          </Routes>
        </SnackbarProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
  return screen.findByRole('button', { name: 'In 1 playlist' });
}

const heart = () => screen.getByRole('button', { name: 'Add to Favorites' });
const row = (name: string) => screen.getByRole('menuitemcheckbox', { name });

describe('SeriesPage: the Playlist button', () => {
  it('stands after the heart', async () => {
    const button = await loadPage();

    expect(comesBefore(heart(), button)).toBe(true);
  });

  it('ticks a playlist holding the show, not one holding only a season', async () => {
    await userEvent.click(await loadPage());

    expect(row('Friday').getAttribute('aria-checked')).toBe('true');
    expect(row('Sunday').getAttribute('aria-checked')).toBe('false');
  });

  it('adds the whole show beside its season', async () => {
    await userEvent.click(await loadPage());
    await userEvent.click(row('Sunday'));

    await screen.findByRole('button', { name: 'In 2 playlists' });
    await waitFor(() =>
      expect(api.saves).toEqual([
        { id: 'sun', items: [SEASON_2, HEAT, HARBOR] },
      ])
    );
  });

  it('takes the show out and leaves its season in', async () => {
    await userEvent.click(await loadPage());
    await userEvent.click(row('Friday'));

    await screen.findByRole('button', { name: 'Add to playlist' });
    await waitFor(() =>
      expect(api.saves).toEqual([{ id: 'fri', items: [SEASON_2] }])
    );
  });

  it.each([
    ['Sunday', 'Added “Harbor & Vine” to “Sunday”.', 'In 2 playlists'],
    ['Friday', 'Removed “Harbor & Vine” from “Friday”.', 'Add to playlist'],
  ])(
    'names the show in the notice of a press on %s, whose Undo puts the playlist back',
    async (name, words, pressed) => {
      const before = PLAYLISTS.find((playlist) => playlist.name === name);
      await userEvent.click(await loadPage());
      await userEvent.click(row(name));
      expect(await screen.findByText(words)).toBeDefined();
      expect(screen.getByRole('button', { name: pressed })).toBeDefined();

      await userEvent.click(screen.getByRole('button', { name: 'Undo' }));

      await screen.findByRole('button', { name: 'In 1 playlist' });
      expect(api.restores).toEqual([before]);
    }
  );

  it('makes a playlist holding the show, named by its title', async () => {
    await userEvent.click(await loadPage());
    await userEvent.click(
      screen.getByRole('menuitem', { name: 'New playlist…' })
    );
    await userEvent.keyboard('Saturday{Enter}');

    expect(
      await screen.findByText('Added “Harbor & Vine” to “Saturday”.')
    ).toBeDefined();
    expect(api.made).toEqual([{ name: 'Saturday', items: [HARBOR] }]);
    expect(pathname()).toBe('/series/harbor');
  });

  it('is reached and used by keyboard, focus coming back to it', async () => {
    const button = await loadPage();
    const user = userEvent.setup();
    heart().focus();

    await user.tab();
    expect(document.activeElement).toBe(button);
    await user.keyboard('{Enter}{ArrowDown}');
    expect(document.activeElement).toBe(row('Sunday'));
    await user.keyboard('{Enter}');

    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'In 2 playlists' })
    );
  });
});
