import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import App from './App';
import type { LibraryTab, PlaylistContinueEntry } from '@/types';
import {
  LocationProbe,
  pathname,
  url,
} from '@/test-support/LocationProbe/LocationProbe';
import {
  createdResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  emptyPlaylistDetailJson,
  makePlaylist,
  playlistDetailJson,
  playlistSummaryJson,
} from '@/test-support/makePlaylist/makePlaylist';
import { movieEntry } from '@/test-support/makeQueueEntry/makeQueueEntry';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import { stubMediaElement } from '@/test-support/stubMediaElement/stubMediaElement';

/**
 * 89, Playlists, Phase 2 (issue #837): the Playlists tab and the **Playlist
 * page** through the real route table, from the third pill to a made playlist's
 * page. Issue #838: the header's search over the names, and _Start on:
 * Playlists_. Issue #840: a row opens its film, and Back returns. Issue #852: a
 * playlist's Continue card plays, and Back returns to the home.
 */

/** What `GET /api/settings` answers as the **Start tab**. */
let startTab: LibraryTab;
/** What `GET /api/playlists` answers. */
let listed: unknown[];
/** The started playlists `GET /api/home` answers. */
let continuePlaylists: PlaylistContinueEntry[];

beforeEach(() => {
  startTab = 'movies';
  listed = [];
  continuePlaylists = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/settings') {
        return Promise.resolve(okResponse(makeSettings({ startTab })));
      }
      if (url === '/api/playlists') {
        return Promise.resolve(
          init?.method === 'POST'
            ? createdResponse(makePlaylist({ id: 'made', name: 'Friday' }))
            : okResponse(listed)
        );
      }
      if (url === '/api/playlists/made') {
        return Promise.resolve(
          okResponse(emptyPlaylistDetailJson('made', 'Friday'))
        );
      }
      if (url === '/api/playlists/sun') {
        return Promise.resolve(
          okResponse(
            playlistDetailJson(
              makePlaylist({
                id: 'sun',
                name: 'Sunday',
                items: [{ kind: 'movie', movieId: 'm1' }],
              }),
              ['Heat']
            )
          )
        );
      }
      if (url === '/api/movies/m1') {
        return Promise.resolve(okResponse(makeMovie({ title: 'Heat' })));
      }
      if (url.includes('/api/home')) {
        return Promise.resolve(
          okResponse({
            continueWatching: [],
            continuePlaylists,
            favorites: [],
            rows: [],
            other: null,
          })
        );
      }
      if (url.includes('/api/genres')) {
        return Promise.resolve(okResponse({ total: 0, genres: [] }));
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderApp(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
      <LocationProbe />
    </MemoryRouter>
  );
}

const tabs = () => screen.findByRole('group', { name: 'Library' });

describe('App: the Playlists tab', () => {
  it('draws no genre, rating or sort control there, and draws them again on Movies', async () => {
    renderApp('/?tab=playlists');

    expect(await screen.findByText('No playlists yet')).toBeDefined();
    const filters = () =>
      screen.queryAllByRole('button', { name: /^(Genre|Rating|Sort)\b/ });
    expect(filters()).toEqual([]);

    await userEvent.click(
      within(await tabs()).getByRole('button', { name: 'Movies' })
    );

    expect(
      await screen.findByRole('button', { name: /^Genre\b/ })
    ).toBeDefined();
    expect(filters()).toHaveLength(3);
  });

  it('opens from its pill, and a playlist made there opens its page', async () => {
    renderApp('/');

    await userEvent.click(
      within(await tabs()).getByRole('button', { name: 'Playlists' })
    );
    const [create] = await screen.findAllByRole('button', {
      name: 'New playlist',
    });
    await userEvent.click(create);
    await userEvent.keyboard('Friday{Enter}');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Friday' })
    ).toBeDefined();
    expect(screen.getByText('Nothing in this playlist yet')).toBeDefined();
    expect(pathname()).toBe('/playlist/made');
  });
});

describe('App: a title opened from its playlist', () => {
  it('opens the film from its row, and Back returns to the playlist', async () => {
    renderApp('/playlist/sun');

    await userEvent.click(
      await screen.findByRole('button', { name: /Heat.*Movie/ })
    );
    await screen.findByRole('heading', { level: 1, name: 'Heat' });
    expect(pathname()).toBe('/movie/m1');

    await userEvent.click(screen.getByRole('button', { name: /^Back\b/ }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sunday' })
    ).toBeDefined();
    expect(pathname()).toBe('/playlist/sun');
  });
});

describe('App: a playlist played from Continue Watching', () => {
  stubMediaElement();

  it('plays its film at once, and Back returns to the home as it was', async () => {
    continuePlaylists = [
      {
        id: 'sun',
        name: 'Sunday',
        collage: [{ titleId: 'm1', posterPath: null, backdropPath: null }],
        current: movieEntry('m1', 'Heat', { resumePositionSeconds: 600 }),
        position: 1,
        total: 1,
      },
    ];
    renderApp('/?q=sun');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Sunday' })
    );
    expect(url()).toBe('/movie/m1/play?playlist=sun&item=movie%3Am1');

    await userEvent.click(await screen.findByRole('button', { name: 'Back' }));

    expect(url()).toBe('/?q=sun');
    expect(await screen.findByRole('button', { name: 'Sunday' })).toBeDefined();
  });
});

describe('App: a search on the Playlists tab', () => {
  it('narrows the cards as it settles, says when none matches, and gives them back', async () => {
    listed = [
      playlistSummaryJson('sun', 'Sunday'),
      playlistSummaryJson('fri', 'Friday family night'),
    ];
    renderApp('/?tab=playlists');
    const sunday = () => screen.queryByRole('button', { name: /“Sunday”/ });
    const friday = () => screen.queryByRole('button', { name: /“Friday/ });
    await screen.findByRole('button', { name: /“Sunday”/ });
    const box = screen.getByRole('textbox', { name: 'Search your playlists' });

    await userEvent.type(box, 'friday');
    await waitFor(() => expect(sunday()).toBeNull());
    expect(friday()).not.toBeNull();

    await userEvent.type(box, 'zebra');
    expect(
      await screen.findByText('No playlist matches “fridayzebra”.')
    ).toBeDefined();
    expect(friday()).toBeNull();

    await userEvent.clear(box);
    await waitFor(() => expect(sunday()).not.toBeNull());
    expect(friday()).not.toBeNull();
  });
});

describe('App: Start on Playlists', () => {
  it('opens on the Playlists tab with no playlist made', async () => {
    startTab = 'playlists';
    renderApp('/');

    expect(await screen.findByText('No playlists yet')).toBeDefined();
    expect(url()).toBe('/?tab=playlists');
    expect(
      within(await tabs())
        .getByRole('button', { name: 'Playlists' })
        .getAttribute('aria-pressed')
    ).toBe('true');
  });

  it('offers in Settings the very tabs the library draws', async () => {
    const names = (group: HTMLElement) =>
      within(group)
        .getAllByRole('button')
        .map((button) => button.textContent);
    const library = renderApp('/?tab=playlists');
    const drawn = names(await tabs());
    library.unmount();

    renderApp('/settings');

    expect(
      names(await screen.findByRole('group', { name: 'Start on' }))
    ).toEqual(drawn);
    expect(drawn).toContain('Playlists');
  });
});
