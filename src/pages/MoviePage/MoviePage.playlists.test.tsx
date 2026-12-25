import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import MoviePage from './MoviePage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import {
  conflictResponse,
  createdResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import {
  LocationProbe,
  navigationType,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  makePlaylist,
  playlistDetailJson,
} from '@/test-support/makePlaylist/makePlaylist';
import type { NewPlaylist, Playlist, PlaylistItemRef } from '@/types';

/**
 * 89, Playlists, Phase 3 (issue #839): the **Playlist button** on the **Movie
 * detail page**. Its menu ticks the playlists holding the film; a press adds
 * the film or takes it out at once, the saves going out one at a time, each
 * with the whole list; and _New playlist…_ makes one holding it, whose notice
 * offers _Open_. Driven at the page, so which unit reads and saves is free.
 * Phase 8 (issue #847): an add and a remove each say so, offering _Undo_, whose
 * own suite is `MoviePage.playlistUndo.test.tsx`.
 */

const NONE = 'Add to playlist';
const ADDED = 'Added “Heat” to “Saturday”.';
const TAKEN = 'You already have a playlist called that.';

const HEAT: PlaylistItemRef = { kind: 'movie', movieId: 'm1' };
const RONIN: PlaylistItemRef = { kind: 'movie', movieId: 'm2' };
const HARBOR: PlaylistItemRef = { kind: 'series', seriesId: 's1' };

/** One `PUT …/items` this page sent, held until the test answers it. */
interface Save {
  id: string;
  items: PlaylistItemRef[];
  accept: () => Promise<void>;
  refuse: () => Promise<void>;
}

/** What the server holds: read by `GET`, written by an accepted save. */
let stored: Playlist[];
let saves: Save[];
/** The bodies of `POST /api/playlists`. */
let made: NewPlaylist[];
/** How `GET /api/playlists` answers. */
let answerList: () => Promise<Response>;
/** Whether a made playlist's name is refused as in use. */
let nameTaken: boolean;

const detail = (playlist: Playlist) =>
  playlistDetailJson(
    playlist,
    playlist.items.map(() => 'A title')
  );

function holdSave(id: string, items: PlaylistItemRef[]): Promise<Response> {
  return new Promise((resolve) => {
    const answer = (response: Response) =>
      act(async () => {
        resolve(response);
      });
    saves.push({
      id,
      items,
      accept: () => {
        const before = stored.find((playlist) => playlist.id === id);
        if (before === undefined) throw new Error(`no playlist ${id}`);
        const after = { ...before, items };
        stored = stored.map((held) => (held.id === id ? after : held));
        return answer(okResponse({ before, detail: detail(after) }));
      },
      refuse: () => answer(serverErrorResponse()),
    });
  });
}

beforeEach(() => {
  stored = [
    makePlaylist({ id: 'fri', name: 'Friday', items: [RONIN, HEAT, HARBOR] }),
    makePlaylist({ id: 'sun', name: 'Sunday', items: [HARBOR, RONIN] }),
    makePlaylist({ id: 'xmas', name: 'Christmas', items: [HEAT] }),
  ];
  saves = [];
  made = [];
  nameTaken = false;
  answerList = () => Promise.resolve(okResponse(stored.map(detail)));

  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url === '/api/movies/m1' && method === 'GET') {
        return Promise.resolve(okResponse(makeMovie({ title: 'Heat' })));
      }
      if (url === '/api/playlists' && method === 'GET') {
        return answerList();
      }
      if (url === '/api/playlists' && method === 'POST') {
        const body = JSON.parse(String(init?.body)) as NewPlaylist;
        made.push(body);
        if (nameTaken) {
          return Promise.resolve(conflictResponse(TAKEN));
        }
        const playlist = makePlaylist({ id: 'made', ...body });
        stored = [...stored, playlist];
        return Promise.resolve(createdResponse(playlist));
      }
      const id = /^\/api\/playlists\/([^/]+)\/items$/.exec(url)?.[1];
      if (id !== undefined && method === 'PUT') {
        const { items } = JSON.parse(String(init?.body)) as {
          items: PlaylistItemRef[];
        };
        return holdSave(id, items);
      }
      return Promise.reject(new Error(`Unexpected ${method} ${url}`));
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderPage() {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/movie/m1']}>
        <LocationProbe />
        <SnackbarProvider>
          <Routes>
            <Route path="/movie/:id" element={<MoviePage />} />
            <Route path="/playlist/:id" element={<h1>Playlist page</h1>} />
          </Routes>
        </SnackbarProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
}

const button = () =>
  screen.getByRole('button', { name: /^(Add to playlist|In \d+ playlists?)$/ });
/** What the button says. */
const says = () => button().getAttribute('aria-label') ?? button().textContent;

/** The page with its playlists read, the film in _Friday_ and _Christmas_. */
async function loadPage() {
  renderPage();
  await screen.findByRole('button', { name: 'In 2 playlists' });
}

/** Presses a row of the button's menu, opening it first. */
async function press(name: string) {
  await userEvent.click(button());
  await userEvent.click(
    screen.getByRole(/^New/.test(name) ? 'menuitem' : 'menuitemcheckbox', {
      name,
    })
  );
}

/** The menu's playlists by name, each with whether it is ticked. */
async function ticks() {
  await userEvent.click(button());
  const rows = screen
    .queryAllByRole('menuitemcheckbox')
    .map((row) => [row.textContent, row.getAttribute('aria-checked')]);
  await userEvent.keyboard('{Escape}');
  return rows;
}

const sent = () => saves.map(({ id, items }) => ({ id, items }));

describe('MoviePage: the Playlist button', () => {
  it('stands after the heart and says how many playlists hold the film', async () => {
    await loadPage();

    expect(
      comesBefore(
        screen.getByRole('button', { name: 'Add to Favorites' }),
        button()
      )
    ).toBe(true);
  });

  it('ticks the playlists holding the film, in the order made, over New playlist…', async () => {
    await loadPage();

    expect(await ticks()).toEqual([
      ['Friday', 'true'],
      ['Sunday', 'false'],
      ['Christmas', 'true'],
    ]);

    await userEvent.click(button());
    const rows = screen.getByRole('menu').querySelectorAll('[role^=menuitem]');
    expect(rows[rows.length - 1].textContent).toBe('New playlist…');
  });

  it('counts only this film: a series of the same id is another title', async () => {
    stored = [
      makePlaylist({
        id: 'fri',
        name: 'Friday',
        items: [{ kind: 'series', seriesId: 'm1' }],
      }),
      makePlaylist({ id: 'sun', name: 'Sunday', items: [HEAT] }),
    ];
    renderPage();

    await screen.findByRole('button', { name: 'In 1 playlist' });
    expect(await ticks()).toEqual([
      ['Friday', 'false'],
      ['Sunday', 'true'],
    ]);
  });

  it.each<[string, () => Promise<Response>]>([
    ['until its read lands', () => new Promise(() => undefined)],
    ['when its read is refused', () => Promise.resolve(serverErrorResponse())],
  ])('is drawn as in none %s, with New playlist… alone', async (_, answer) => {
    answerList = answer;
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: NONE }));

    const menu = screen.getByRole('menu');
    expect(
      Array.from(
        menu.querySelectorAll('[role^=menuitem]'),
        (row) => row.textContent
      )
    ).toEqual(['New playlist…']);
    expect(screen.queryAllByRole('status')).toEqual([]);
  });
});

describe('MoviePage: a press on a playlist', () => {
  it('adds the film at the end at once, offering Undo once saved', async () => {
    await loadPage();

    await press('Sunday');

    expect(says()).toBe('In 3 playlists');
    expect(await ticks()).toContainEqual(['Sunday', 'true']);
    expect(sent()).toEqual([{ id: 'sun', items: [HARBOR, RONIN, HEAT] }]);

    await saves[0].accept();

    expect(says()).toBe('In 3 playlists');
    expect(await screen.findByText('Added “Heat” to “Sunday”.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDefined();
  });

  it('takes the film out at once, the others in their order, offering Undo once saved', async () => {
    await loadPage();

    await press('Friday');

    expect(says()).toBe('In 1 playlist');
    expect(await ticks()).toContainEqual(['Friday', 'false']);
    expect(sent()).toEqual([{ id: 'fri', items: [RONIN, HARBOR] }]);

    await saves[0].accept();

    expect(says()).toBe('In 1 playlist');
    expect(
      await screen.findByText('Removed “Heat” from “Friday”.')
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDefined();
  });

  it('sends one save at a time, in the order pressed, each shown at once', async () => {
    await loadPage();

    await press('Sunday');
    await press('Friday');
    await press('Sunday');

    expect(await ticks()).toEqual([
      ['Friday', 'false'],
      ['Sunday', 'false'],
      ['Christmas', 'true'],
    ]);
    expect(saves).toHaveLength(1);

    await saves[0].accept();
    await waitFor(() => expect(saves).toHaveLength(2));
    await saves[1].accept();
    await waitFor(() => expect(saves).toHaveLength(3));
    await saves[2].accept();

    expect(sent()).toEqual([
      { id: 'sun', items: [HARBOR, RONIN, HEAT] },
      { id: 'fri', items: [RONIN, HARBOR] },
      { id: 'sun', items: [HARBOR, RONIN] },
    ]);
    expect(says()).toBe('In 1 playlist');
  });

  it.each([
    ['Sunday', 'false'],
    ['Friday', 'true'],
  ])('puts %s back in silence when refused', async (name, was) => {
    await loadPage();
    await press(name);

    await saves[0].refuse();

    expect(says()).toBe('In 2 playlists');
    expect(await ticks()).toContainEqual([name, was]);
    expect(screen.queryAllByRole('status')).toEqual([]);
    expect(screen.queryAllByRole('alert')).toEqual([]);
  });

  it('still sends the next save after one refused, and keeps it', async () => {
    await loadPage();
    await press('Sunday');
    await press('Friday');

    await saves[0].refuse();
    await waitFor(() => expect(saves).toHaveLength(2));
    await saves[1].accept();

    expect(await ticks()).toEqual([
      ['Friday', 'false'],
      ['Sunday', 'false'],
      ['Christmas', 'true'],
    ]);
  });

  it('is reached and made by keyboard, focus coming back to the button', async () => {
    await loadPage();
    const user = userEvent.setup();
    screen.getByRole('button', { name: 'Add to Favorites' }).focus();

    await user.tab();
    expect(document.activeElement).toBe(button());
    await user.keyboard('{Enter}{ArrowDown}');
    expect(document.activeElement).toBe(
      screen.getByRole('menuitemcheckbox', { name: 'Sunday' })
    );
    await user.keyboard('{Enter}');

    expect(sent().map(({ id }) => id)).toEqual(['sun']);
    expect(document.activeElement).toBe(button());
  });
});

describe('MoviePage: New playlist…', () => {
  /** Opens the name dialog and accepts _Saturday_ in it. */
  async function makeSaturday() {
    await press('New playlist…');
    expect(screen.getByRole('dialog', { name: 'New playlist' })).toBeDefined();
    await userEvent.keyboard('Saturday{Enter}');
  }

  it('makes one holding the film, stays here and ticks it', async () => {
    await loadPage();

    await makeSaturday();

    expect(await screen.findByText(ADDED)).toBeDefined();
    expect(made).toEqual([{ name: 'Saturday', items: [HEAT] }]);
    expect(saves).toEqual([]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(pathname()).toBe('/movie/m1');
    await screen.findByRole('button', { name: 'In 3 playlists' });
    expect(await ticks()).toEqual([
      ['Friday', 'true'],
      ['Sunday', 'false'],
      ['Christmas', 'true'],
      ['Saturday', 'true'],
    ]);
  });

  it('goes to it on Open', async () => {
    await loadPage();
    await makeSaturday();

    await userEvent.click(await screen.findByRole('button', { name: 'Open' }));

    expect(pathname()).toBe('/playlist/made');
    expect(navigationType()).toBe('PUSH');
    await waitFor(() => expect(screen.queryByText(ADDED)).toBeNull());
  });

  it('says a name is in use, and raises no notice', async () => {
    nameTaken = true;
    await loadPage();

    await makeSaturday();

    expect(await screen.findByText(TAKEN)).toBeDefined();
    expect(screen.getByRole('dialog')).toBeDefined();
    expect(screen.queryByText(ADDED)).toBeNull();
    expect(says()).toBe('In 2 playlists');
  });
});
