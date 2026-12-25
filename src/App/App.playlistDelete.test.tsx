import { StrictMode } from 'react';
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
 * back to the tab. `StrictMode` mounts the tab twice, and loses neither. A page
 * left before the delete is stored takes nobody anywhere.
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

function renderApp(
  entries: Array<string | Location>,
  options?: { wrapper: typeof StrictMode }
) {
  return render(
    <MemoryRouter initialEntries={entries}>
      <App />
      <Recorder />
      <LocationProbe withBack />
    </MemoryRouter>,
    options
  );
}

const card = (name: string) =>
  screen.findByRole('button', { name: new RegExp(`^Playlist “${name}”`) });

/** On _Friday_'s page, asks to delete it by its ⋯, and confirms it. */
async function confirmDelete() {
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
}

/** From the tab, opens _Friday_ and deletes it by its ⋯. */
async function deleteFridayFromItsPage() {
  await userEvent.click(await card('Friday'));
  await confirmDelete();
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

  it('raises its one notice under StrictMode, where it stays up and works', async () => {
    renderApp(['/?tab=playlists'], { wrapper: StrictMode });
    await deleteFridayFromItsPage();

    expect(screen.getAllByText(DELETED)).toHaveLength(1);
    expect(visited[visited.length - 1].state).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(await card('Friday')).toBeDefined();
    expect(api.stored('fri')?.name).toBe('Friday');
    await waitFor(() => expect(screen.queryByText(DELETED)).toBeNull());
  });

  it('still goes once the page is left mid-save, and takes nobody anywhere', async () => {
    renderApp(['/settings', '/playlist/fri']);
    await screen.findByRole('heading', { level: 1, name: 'Friday' });
    api.hold();
    await userEvent.click(screen.getByRole('button', { name: 'Loop' }));
    await confirmDelete();
    expect(api.deletes).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(pathname()).toBe('/settings');
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();

    expect(api.deletes).toEqual(['fri']);
    expect(pathname()).toBe('/settings');
    expect(screen.queryByText(DELETED)).toBeNull();
  });
});
