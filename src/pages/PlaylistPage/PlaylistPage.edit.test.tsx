import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlaylistPage from './PlaylistPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { fakePlaylistsApi } from '@/test-support/fakePlaylistsApi/fakePlaylistsApi';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import type { Playlist, PlaylistItemRef } from '@/types';

/**
 * 89, Playlists, Phase 8 (issue #847): each row's ⋯ on the **Playlist page**.
 * _Move up_ and _Move down_, disabled where they have nowhere to go, step past
 * a hidden season; _Remove from playlist_ raises an **Undo notice**, which puts
 * the whole **Playlist** back, its order and **Playlist cursor** included. Any
 * newer edit takes a standing one off. Over an in-memory api, so how the page
 * reads what an Undo stored is free.
 */

const HEAT: PlaylistItemRef = { kind: 'movie', movieId: 'm1' };
const RONIN: PlaylistItemRef = { kind: 'movie', movieId: 'm2' };
const HARBOR: PlaylistItemRef = { kind: 'series', seriesId: 'harbor' };
const SEASON_2: PlaylistItemRef = {
  kind: 'season',
  seriesId: 'harbor',
  season: 2,
};
/** A season with no episodes left: stored, and never drawn. */
const HIDDEN: PlaylistItemRef = {
  kind: 'season',
  seriesId: 'harbor',
  season: 9,
};

const LIBRARY = {
  'movie:m1': { title: 'Heat' },
  'movie:m2': { title: 'Ronin' },
  'series:harbor': { title: 'Harbor & Vine', episodeCount: 9 },
  'season:harbor:2': { title: 'Harbor & Vine', episodeCount: 8 },
  'season:harbor:9': { title: 'Harbor & Vine', episodeCount: 0 },
};

/** What tells each row apart: a film's title, a show's kind. */
const NAMES = ['Heat', 'Ronin', 'Season 2', 'Series'];

let api: ReturnType<typeof fakePlaylistsApi>;

beforeEach(() => {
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

/** Opens _Friday_ holding `items`. */
async function openFriday(
  items: PlaylistItemRef[],
  overrides: Partial<Playlist> = {}
): Promise<Playlist> {
  const friday = makePlaylist({
    id: 'fri',
    name: 'Friday',
    items,
    ...overrides,
  });
  api = fakePlaylistsApi([friday], {}, LIBRARY);
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/playlist/fri']}>
        <LocationProbe />
        <SnackbarProvider>
          <Routes>
            <Route path="/playlist/:id" element={<PlaylistPage />} />
          </Routes>
        </SnackbarProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
  await screen.findByRole('heading', { level: 1, name: 'Friday' });
  return friday;
}

const nameOf = (row: HTMLElement) =>
  NAMES.find((name) => row.textContent?.includes(name));

/** The rows drawn, top to bottom. */
const order = () => screen.queryAllByRole('listitem').map(nameOf);

function row(name: string) {
  const found = screen
    .getAllByRole('listitem')
    .find((each) => nameOf(each) === name);
  if (found === undefined) throw new Error(`no row ${name}`);
  return found;
}

const more = (name: string) =>
  within(row(name)).getByRole('button', { name: /^More for / });

const choice = (label: string) => screen.getByRole('menuitem', { name: label });

/** Chooses `label` in the ⋯ of `name`'s row. */
async function choose(name: string, label: string) {
  await userEvent.click(more(name));
  await userEvent.click(choice(label));
}

const undos = () => screen.queryAllByRole('button', { name: 'Undo' });
const playLabel = () =>
  screen.getByRole('button', { name: /^(Play|Resume)/ }).textContent;
/** The row that says the playlist is on it. */
const currentRow = () =>
  order().find(
    (name) => within(row(name!)).queryByText(/^(Up next|Resume)/) !== null
  );

/** Takes _Heat_ out, and waits for its Undo to stand. */
async function removeHeat() {
  await choose('Heat', 'Remove from playlist');
  await screen.findByRole('button', { name: 'Undo' });
}

describe('PlaylistPage: a row’s ⋯', () => {
  it('names its title', async () => {
    await openFriday([HEAT, SEASON_2, RONIN]);

    expect(
      within(row('Heat')).getByRole('button', { name: 'More for Heat' })
    ).toBeDefined();
    expect(
      within(row('Season 2')).getByRole('button', {
        name: /^More for Harbor & Vine/,
      })
    ).toBeDefined();
  });

  it('offers Move up, Move down and Remove from playlist, and opens no title', async () => {
    await openFriday([HEAT, RONIN]);

    await userEvent.click(more('Heat'));

    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent)
    ).toEqual(['Move up', 'Move down', 'Remove from playlist']);
    expect(pathname()).toBe('/playlist/fri');
  });

  it.each<[string, PlaylistItemRef[], string, string[]]>([
    ['up on the first', [HEAT, SEASON_2, RONIN], 'Heat', ['Move up']],
    ['neither on one between', [HEAT, SEASON_2, RONIN], 'Season 2', []],
    ['down on the last', [HEAT, SEASON_2, RONIN], 'Ronin', ['Move down']],
    ['both on the only one', [HEAT], 'Heat', ['Move up', 'Move down']],
    [
      'up on the first drawn, under a hidden season',
      [HIDDEN, HEAT, RONIN],
      'Heat',
      ['Move up'],
    ],
    [
      'down on the last drawn, over a hidden season',
      [HEAT, RONIN, HIDDEN],
      'Ronin',
      ['Move down'],
    ],
  ])('disables %s', async (_, items, name, disabled) => {
    await openFriday(items);

    await userEvent.click(more(name));

    expect(
      screen
        .getAllByRole('menuitem')
        .filter((item) => item.getAttribute('aria-disabled') === 'true')
        .map((item) => item.textContent)
    ).toEqual(disabled);
    for (const label of disabled) {
      await userEvent.click(choice(label));
    }
    expect(api.saves).toEqual([]);
  });

  it('is reached and used by keyboard', async () => {
    await openFriday([HEAT, SEASON_2, RONIN]);
    const user = userEvent.setup();
    within(row('Heat'))
      .getByRole('button', { name: /Heat.*Movie/ })
      .focus();

    await user.tab();
    expect(document.activeElement).toBe(more('Heat'));
    await user.keyboard('{Enter}{ArrowDown}');
    expect(document.activeElement).toBe(choice('Move down'));
    await user.keyboard('{Enter}');

    expect(order()).toEqual(['Season 2', 'Heat', 'Ronin']);
    expect(pathname()).toBe('/playlist/fri');
  });
});

describe('PlaylistPage: a move', () => {
  it.each<[string, string, string[], PlaylistItemRef[]]>([
    [
      'Ronin',
      'Move up',
      ['Heat', 'Ronin', 'Season 2'],
      [HEAT, RONIN, SEASON_2],
    ],
    [
      'Heat',
      'Move down',
      ['Season 2', 'Heat', 'Ronin'],
      [SEASON_2, HEAT, RONIN],
    ],
  ])(
    'of %s, %s, shows at once, sends the whole list and offers no Undo',
    async (name, label, shown, items) => {
      await openFriday([HEAT, SEASON_2, RONIN]);
      api.hold();

      await choose(name, label);

      expect(order()).toEqual(shown);
      expect(
        screen.getAllByRole('listitem').map((each) => each.textContent?.[0])
      ).toEqual(['1', '2', '3']);
      await waitFor(() => expect(api.held).toHaveLength(1));
      await api.acceptAll();
      expect(api.saves).toEqual([{ id: 'fri', items }]);
      expect(order()).toEqual(shown);
      expect(screen.queryAllByRole('status')).toEqual([]);
    }
  );

  it.each<[string, string, PlaylistItemRef[]]>([
    ['Heat', 'Move down', [HEAT, HIDDEN, RONIN]],
    ['Ronin', 'Move up', [HEAT, HIDDEN, RONIN]],
  ])(
    'of %s, %s, steps past a hidden season, which stays stored',
    async (name, label, items) => {
      await openFriday(items);

      await choose(name, label);

      expect(order()).toEqual(['Ronin', 'Heat']);
      await waitFor(() => expect(api.saves).toHaveLength(1));
      const [saved] = api.saves;
      expect(saved.items).toHaveLength(3);
      expect(saved.items).toContainEqual(HIDDEN);
      expect(saved.items.filter((ref) => ref.kind === 'movie')).toEqual([
        RONIN,
        HEAT,
      ]);
      expect(order()).toEqual(['Ronin', 'Heat']);
    }
  );

  it('waits for the one before it, and is made on top of it', async () => {
    await openFriday([HEAT, SEASON_2, RONIN]);
    api.hold();

    await choose('Heat', 'Move down');
    await choose('Heat', 'Move down');

    expect(order()).toEqual(['Season 2', 'Ronin', 'Heat']);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(api.saves.map(({ items }) => items)).toEqual([
      [SEASON_2, HEAT, RONIN],
      [SEASON_2, RONIN, HEAT],
    ]);
    expect(order()).toEqual(['Season 2', 'Ronin', 'Heat']);
  });

  it('is put back in silence when refused', async () => {
    await openFriday([HEAT, RONIN]);
    api.hold();
    await choose('Heat', 'Move down');
    expect(order()).toEqual(['Ronin', 'Heat']);

    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.held[0].refuse();

    expect(order()).toEqual(['Heat', 'Ronin']);
    expect(screen.queryAllByRole('status')).toEqual([]);
    expect(screen.queryAllByRole('alert')).toEqual([]);
  });
});

describe('PlaylistPage: Remove from playlist', () => {
  it.each<[string, string, PlaylistItemRef[]]>([
    ['Heat', 'Heat', [SEASON_2, HARBOR, RONIN]],
    ['Season 2', 'Harbor & Vine · Season 2', [HEAT, HARBOR, RONIN]],
    ['Series', 'Harbor & Vine', [HEAT, SEASON_2, RONIN]],
  ])(
    'takes %s out at once, and says so as “%s” with Undo',
    async (name, title, items) => {
      await openFriday([HEAT, SEASON_2, HARBOR, RONIN]);
      api.hold();

      await choose(name, 'Remove from playlist');

      const left = NAMES.filter((each) => each !== name);
      expect(order()).toHaveLength(3);
      expect(order()).toEqual(expect.arrayContaining(left));
      await waitFor(() => expect(api.held).toHaveLength(1));
      await api.acceptAll();
      expect(api.saves).toEqual([{ id: 'fri', items }]);
      expect(
        await screen.findByText(`Removed “${title}” from “Friday”.`)
      ).toBeDefined();
      expect(undos()).toHaveLength(1);
    }
  );

  it('keeps a hidden season stored', async () => {
    await openFriday([HEAT, HIDDEN, RONIN]);

    await removeHeat();

    expect(api.saves).toEqual([{ id: 'fri', items: [HIDDEN, RONIN] }]);
  });

  it('is put back in silence when refused', async () => {
    await openFriday([HEAT, RONIN]);
    api.hold();
    await choose('Heat', 'Remove from playlist');
    expect(order()).toEqual(['Ronin']);

    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.held[0].refuse();

    expect(order()).toEqual(['Heat', 'Ronin']);
    expect(screen.queryAllByRole('status')).toEqual([]);
    expect(screen.queryAllByRole('alert')).toEqual([]);
  });
});

describe('PlaylistPage: Undo', () => {
  it('brings back the order and the place', async () => {
    const friday = await openFriday([RONIN, HEAT, SEASON_2], {
      loop: true,
      cursor: { itemKey: 'movie:m1', episodeId: null },
      lastPlayedAt: '2026-12-04T20:00:00.000Z',
    });
    expect(playLabel()).toBe('Resume · 2 of 3');
    expect(currentRow()).toBe('Heat');

    await removeHeat();

    // The title it was on is out, so it is not started.
    expect(playLabel()).toBe('Play');
    expect(currentRow()).toBe('Ronin');

    await userEvent.click(undos()[0]);

    await waitFor(() => expect(order()).toEqual(['Ronin', 'Heat', 'Season 2']));
    expect(playLabel()).toBe('Resume · 2 of 3');
    expect(currentRow()).toBe('Heat');
    expect(api.restores).toEqual([friday]);
    expect(undos()).toEqual([]);
  });

  it('leaves out a title deleted meanwhile', async () => {
    await openFriday([RONIN, HEAT, SEASON_2]);
    await removeHeat();
    api.deleteTitle('movie:m2');

    await userEvent.click(undos()[0]);

    await waitFor(() => expect(order()).toEqual(['Heat', 'Season 2']));
  });

  it.each<[string, () => Promise<void>]>([
    ['a move', () => choose('Ronin', 'Move down')],
    [
      'Loop',
      () => userEvent.click(screen.getByRole('button', { name: 'Loop' })),
    ],
  ])('is taken off at once by %s, which raises none', async (_, edit) => {
    await openFriday([HEAT, RONIN, SEASON_2]);
    await removeHeat();
    api.hold();

    await edit();

    expect(undos()).toEqual([]);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(undos()).toEqual([]);
    expect(screen.queryAllByRole('status')).toEqual([]);
  });

  it('is taken off at once by another remove, whose own then stands', async () => {
    await openFriday([HEAT, RONIN, SEASON_2]);
    await removeHeat();
    api.hold();

    await choose('Ronin', 'Remove from playlist');

    expect(undos()).toEqual([]);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(
      await screen.findByText('Removed “Ronin” from “Friday”.')
    ).toBeDefined();
    expect(undos()).toHaveLength(1);
    await userEvent.click(undos()[0]);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    await waitFor(() => expect(order()).toEqual(['Ronin', 'Season 2']));
  });

  it.each<[string, () => Promise<void>]>([
    ['a move', () => choose('Ronin', 'Move down')],
    [
      'Loop',
      () => userEvent.click(screen.getByRole('button', { name: 'Loop' })),
    ],
  ])('is not raised by a remove that %s followed', async (_, edit) => {
    await openFriday([HEAT, RONIN, SEASON_2]);
    api.hold();
    await choose('Heat', 'Remove from playlist');
    await waitFor(() => expect(api.held).toHaveLength(1));

    await edit();
    await api.acceptAll();

    expect(api.saves[0]).toEqual({ id: 'fri', items: [RONIN, SEASON_2] });
    expect(undos()).toEqual([]);
  });

  it('is saved before a Loop pressed after it, which it does not reverse', async () => {
    await openFriday([HEAT, RONIN]);
    await removeHeat();
    api.hold();

    await userEvent.click(undos()[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Loop' }));

    await waitFor(() => expect(api.held).toHaveLength(1));
    expect(api.held[0].to).toBe('PUT /api/playlists/fri');
    await api.acceptAll();
    expect(order()).toEqual(['Heat', 'Ronin']);
    expect(
      screen.getByRole('button', { name: 'Loop' }).getAttribute('aria-pressed')
    ).toBe('true');
  });

  it('leaves the page as it was, in silence, when refused', async () => {
    await openFriday([HEAT, RONIN]);
    await removeHeat();
    api.hold();

    await userEvent.click(undos()[0]);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.held[0].refuse();

    expect(order()).toEqual(['Ronin']);
    expect(screen.queryAllByRole('status')).toEqual([]);
    expect(screen.queryAllByRole('alert')).toEqual([]);
  });
});
