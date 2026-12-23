import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import SeasonPage from './SeasonPage';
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
import { visibleLabel } from '@/test-support/visibleLabel/visibleLabel';
import type { PlaylistItemRef } from '@/types';

/**
 * 89, Playlists, Phase 4 (issue #841): the **Playlist button** as the
 * _Playlists ▾_ pill on the **Season page**, for the season on screen: not for
 * its show, nor for another season, though a **Sideways move** goes from one
 * to the other. The presses themselves are `MoviePage.playlists.test.tsx`'s.
 * Phase 8 (issue #847): the **Undo notice** names the show and the season.
 */

const HARBOR: PlaylistItemRef = { kind: 'series', seriesId: 'harbor' };
const season = (number: number): PlaylistItemRef => ({
  kind: 'season',
  seriesId: 'harbor',
  season: number,
});

const PLAYLISTS = [
  makePlaylist({ id: 'fri', name: 'Friday', items: [HARBOR, season(2)] }),
  makePlaylist({ id: 'sun', name: 'Sunday', items: [HARBOR, season(1)] }),
  makePlaylist({ id: 'xmas', name: 'Christmas', items: [season(1)] }),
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

/** Season 2's page with its playlists read, the season in _Friday_ alone. */
async function loadPage() {
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/series/harbor/season/2']}>
        <LocationProbe />
        <SnackbarProvider>
          <Routes>
            <Route path="/series/:id/season/:n" element={<SeasonPage />} />
          </Routes>
        </SnackbarProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
  return screen.findByRole('button', { name: 'In 1 playlist' });
}

/** The **Watched menu**'s pill, apart from the rows' _Watched · S02E01_. */
const watchedPill = () => screen.getByRole('button', { name: /^Watched\W*$/ });
const row = (name: string) => screen.getByRole('menuitemcheckbox', { name });

/** The open menu's playlists by name, each with whether it is ticked. */
const ticks = () =>
  screen
    .getAllByRole('menuitemcheckbox')
    .map((item) => [item.textContent, item.getAttribute('aria-checked')]);

describe('SeasonPage: the Playlist button', () => {
  it('is the Playlists pill, before Watched', async () => {
    const button = await loadPage();

    expect(visibleLabel(button).trim()).toBe('Playlists');
    expect(comesBefore(button, watchedPill())).toBe(true);
  });

  it('ticks the playlists holding this season, not its show or another', async () => {
    await userEvent.click(await loadPage());

    expect(ticks()).toEqual([
      ['Friday', 'true'],
      ['Sunday', 'false'],
      ['Christmas', 'false'],
    ]);
  });

  it('ticks the other season’s playlists after a move to it', async () => {
    await loadPage();

    await userEvent.click(screen.getByRole('button', { name: /^S01/ }));

    const button = await screen.findByRole('button', {
      name: 'In 2 playlists',
    });
    expect(pathname()).toBe('/series/harbor/season/1');
    await userEvent.click(button);
    expect(ticks()).toEqual([
      ['Friday', 'false'],
      ['Sunday', 'true'],
      ['Christmas', 'true'],
    ]);
  });

  it('adds the season beside its show and another season', async () => {
    await userEvent.click(await loadPage());
    await userEvent.click(row('Sunday'));

    await screen.findByRole('button', { name: 'In 2 playlists' });
    await waitFor(() =>
      expect(api.saves).toEqual([
        { id: 'sun', items: [HARBOR, season(1), season(2)] },
      ])
    );
  });

  it('takes the season out and leaves its show in', async () => {
    await userEvent.click(await loadPage());
    await userEvent.click(row('Friday'));

    await screen.findByRole('button', { name: 'Add to playlist' });
    await waitFor(() =>
      expect(api.saves).toEqual([{ id: 'fri', items: [HARBOR] }])
    );
  });

  it.each([
    [
      'Sunday',
      'Added “Harbor & Vine · Season 2” to “Sunday”.',
      'In 2 playlists',
    ],
    [
      'Friday',
      'Removed “Harbor & Vine · Season 2” from “Friday”.',
      'Add to playlist',
    ],
  ])(
    'names the season in the notice of a press on %s, whose Undo puts the playlist back',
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

  it('keeps a standing Undo over a move to another season, for the one it was raised for', async () => {
    await userEvent.click(await loadPage());
    await userEvent.click(row('Friday'));
    await screen.findByRole('button', { name: 'Undo' });

    await userEvent.click(screen.getByRole('button', { name: /^S01/ }));
    await screen.findByRole('button', { name: 'In 2 playlists' });
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(api.restores).toEqual([PLAYLISTS[0]]));
  });

  it('makes a playlist holding the season, named by its show and number', async () => {
    await userEvent.click(await loadPage());
    await userEvent.click(
      screen.getByRole('menuitem', { name: 'New playlist…' })
    );
    await userEvent.keyboard('Saturday{Enter}');

    expect(
      await screen.findByText('Added “Harbor & Vine · Season 2” to “Saturday”.')
    ).toBeDefined();
    expect(api.made).toEqual([{ name: 'Saturday', items: [season(2)] }]);
    expect(pathname()).toBe('/series/harbor/season/2');
  });

  it('shuts on a press outside, which does nothing else', async () => {
    await userEvent.click(await loadPage());

    await userEvent.click(screen.getByRole('button', { name: /^S01/ }));

    expect(screen.queryByRole('menu')).toBeNull();
    expect(pathname()).toBe('/series/harbor/season/2');
  });

  it('is used by keyboard, focus coming back to it, and Watched is next', async () => {
    const button = await loadPage();
    const user = userEvent.setup();
    screen.getByRole('button', { name: /^Play/ }).focus();

    await user.tab();
    expect(document.activeElement).toBe(button);
    await user.keyboard('{Enter}{ArrowDown}');
    expect(document.activeElement).toBe(row('Sunday'));
    await user.keyboard('{Enter}');
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'In 2 playlists' })
    );

    await user.tab();
    expect(document.activeElement).toBe(watchedPill());
  });
});
