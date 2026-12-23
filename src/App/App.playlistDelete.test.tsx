import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, type Location } from 'react-router-dom';

import App from './App';
import { fakePlaylistsApi } from '@/test-support/fakePlaylistsApi/fakePlaylistsApi';
import {
  LocationProbe,
  pathname,
  url,
} from '@/test-support/LocationProbe/LocationProbe';
import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';

/**
 * 89, Playlists, Phase 9 (issue #849): a delete from the **Playlist page**
 * through the real route table. Back never reaches the deleted playlist, and
 * the tab's **Undo notice** is raised once: not by a reload, and not by coming
 * back to the tab.
 */

const DELETED = 'Deleted “Friday”.';

let api: ReturnType<typeof fakePlaylistsApi>;
/** Every place the router has been, the last one last. */
let visited: Location[];

beforeEach(() => {
  visited = [];
  api = fakePlaylistsApi(
    [
      makePlaylist({ id: 'fri', name: 'Friday' }),
      makePlaylist({ id: 'sun', name: 'Sunday' }),
    ],
    {
      '/api/settings': makeSettings(),
      '/api/genres': { total: 0, genres: [] },
    }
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

function Recorder() {
  const location = useLocation();
  if (visited[visited.length - 1] !== location) {
    visited.push(location);
  }
  return null;
}

function renderApp(entries: Array<string | Location>) {
  return render(
    <MemoryRouter initialEntries={entries}>
      <App />
      <Recorder />
      <LocationProbe withBack />
    </MemoryRouter>
  );
}

const card = (name: string) =>
  screen.findByRole('button', { name: new RegExp(`^Playlist “${name}”`) });

/** From the tab, opens _Friday_ and deletes it by its ⋯. */
async function deleteFridayFromItsPage() {
  await userEvent.click(await card('Friday'));
  await userEvent.click(
    await screen.findByRole('button', { name: 'More for this playlist' })
  );
  await userEvent.click(
    screen.getByRole('menuitem', { name: 'Delete playlist' })
  );
  await userEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: 'Delete',
    })
  );
  await screen.findByText(DELETED);
  await card('Sunday');
}

describe('App: a playlist deleted from its page', () => {
  it('is never reached by Back', async () => {
    renderApp(['/settings', '/?tab=playlists']);
    await deleteFridayFromItsPage();
    expect(url()).toBe('/?tab=playlists');
    const since = visited.length;

    // As many steps back as there were entries: past the first, Back stays.
    for (let i = 0; i < 4 && pathname() !== '/settings'; i += 1) {
      await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    }

    expect(pathname()).toBe('/settings');
    expect(
      visited.slice(since).map((location) => location.pathname)
    ).not.toContain('/playlist/fri');
  });

  it('raises no second notice on a reload', async () => {
    const app = renderApp(['/?tab=playlists']);
    await deleteFridayFromItsPage();
    // The browser keeps an entry's state over a reload.
    const here = visited[visited.length - 1];
    app.unmount();

    renderApp([here]);

    await card('Sunday');
    expect(url()).toBe('/?tab=playlists');
    expect(screen.queryByText(DELETED)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('raises no second notice on coming back to the tab', async () => {
    renderApp(['/?tab=playlists']);
    await deleteFridayFromItsPage();

    await userEvent.click(await card('Sunday'));
    await screen.findByRole('heading', { level: 1, name: 'Sunday' });
    await waitFor(() => expect(screen.queryByText(DELETED)).toBeNull());
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));

    await card('Sunday');
    expect(screen.queryByText(DELETED)).toBeNull();
  });
});
