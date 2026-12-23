import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { PlaylistGrid } from './PlaylistGrid';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { fakePlaylistsApi } from '@/test-support/fakePlaylistsApi/fakePlaylistsApi';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';

/**
 * 89, Playlists, Phase 9 (issue #849): the Playlists tab's edit mode. _Edit_
 * puts a _Delete_ on every **Playlist card**; one asks first, then takes the
 * playlist off and raises an **Undo notice**, which makes it again in its old
 * spot. A delete takes a standing notice off. The focus goes to the next
 * card's _Delete_, or the previous one's; _Edit_ leaves with the last card, and
 * the focus then goes to _New playlist_.
 */

const HINT =
  'Delete playlists you no longer need. Their titles stay in your library.';
const BODY =
  'The playlist is deleted. The titles in it stay in your library and keep their watch history.';

const SUNDAY = makePlaylist({
  id: 'sun',
  name: 'Sunday',
  createdAt: '2026-12-01T20:00:00.000Z',
});
const FRIDAY = makePlaylist({
  id: 'fri',
  name: 'Friday',
  loop: true,
  items: [
    { kind: 'movie', movieId: 'm2' },
    { kind: 'movie', movieId: 'm1' },
  ],
  cursor: { itemKey: 'movie:m1', episodeId: null },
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
  api = fakePlaylistsApi([SUNDAY, FRIDAY, CHRISTMAS]);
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

async function openTab(entry = '/?tab=playlists') {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <PlaylistGrid />
        </SnackbarProvider>
      </ThemeProvider>
      <LocationProbe />
    </MemoryRouter>
  );
  await screen.findByRole('heading', { name: 'Playlists' });
}

const edit = () => screen.queryByRole('button', { name: 'Edit Playlists' });
const done = () =>
  screen.queryByRole('button', { name: 'Done editing Playlists' });
const deleteOf = (name: string) =>
  screen.getByRole('button', { name: `Delete “${name}”` });
/** The playlists a _Delete_ is drawn for, in order. */
const deletable = () =>
  screen
    .queryAllByRole('button', { name: /^Delete “/ })
    .map(
      (button) => /“(.*)”/.exec(button.getAttribute('aria-label') ?? '')?.[1]
    );
/** The cards that open, in order. */
const opening = () => screen.queryAllByRole('button', { name: /^Playlist “/ });
const dialog = () => screen.queryByRole('alertdialog');
const undos = () => screen.queryAllByRole('button', { name: 'Undo' });
const newPlaylists = () =>
  screen.getAllByRole('button', { name: 'New playlist' });

async function startEditing(entry?: string) {
  await openTab(entry);
  await userEvent.click(screen.getByRole('button', { name: 'Edit Playlists' }));
}

/** Presses the dialog's own _Delete_. */
const confirm = () =>
  userEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: 'Delete',
    })
  );

/** Asks to delete `name`, and confirms it. */
async function deletePlaylist(name: string) {
  await userEvent.click(deleteOf(name));
  await confirm();
}

describe('PlaylistGrid: Edit', () => {
  it('puts a Delete on every card and says so, until Done', async () => {
    await openTab();
    expect(edit()?.getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByText(HINT)).toBeNull();
    expect(deletable()).toEqual([]);

    await userEvent.click(
      screen.getByRole('button', { name: 'Edit Playlists' })
    );

    expect(deletable()).toEqual(['Sunday', 'Friday', 'Christmas']);
    expect(opening()).toEqual([]);
    expect(screen.getByText(HINT).closest('[role="status"]')).not.toBeNull();

    await userEvent.click(
      screen.getByRole('button', { name: 'Done editing Playlists' })
    );

    expect(deletable()).toEqual([]);
    expect(opening()).toHaveLength(3);
    expect(screen.queryByText(HINT)).toBeNull();
    expect(edit()).not.toBeNull();
  });

  it('is not offered with none made', async () => {
    api = fakePlaylistsApi([]);
    await openTab();

    expect(screen.getByText('No playlists yet')).toBeDefined();
    expect(edit()).toBeNull();
  });

  it('is not offered when a search finds none', async () => {
    await openTab('/?tab=playlists&q=zebra');

    expect(screen.getByText('Nothing here')).toBeDefined();
    expect(edit()).toBeNull();
  });

  it('reaches Done, New playlist, then each Delete, by Tab', async () => {
    await startEditing();
    const user = userEvent.setup();
    expect(document.activeElement).toBe(done());

    await user.tab();
    expect(document.activeElement).toBe(newPlaylists()[0]);
    for (const name of ['Sunday', 'Friday', 'Christmas']) {
      await user.tab();
      expect(document.activeElement).toBe(deleteOf(name));
    }
  });
});

describe('PlaylistGrid: Delete asks first', () => {
  it('names the playlist and says its titles stay; a stray Enter deletes nothing', async () => {
    await startEditing();
    const user = userEvent.setup();
    deleteOf('Friday').focus();

    await user.keyboard('{Enter}');

    const card = screen.getByRole('alertdialog', { name: 'Delete “Friday”?' });
    expect(within(card).getByText(BODY)).toBeDefined();
    expect(document.activeElement).toBe(card);
    await user.keyboard('{Enter}');
    expect(dialog()).not.toBeNull();
    expect(api.deletes).toEqual([]);
    expect(pathname()).toBe('/');
  });

  it.each<[string, () => Promise<void>]>([
    [
      'Cancel',
      () => userEvent.click(screen.getByRole('button', { name: 'Cancel' })),
    ],
    ['Escape', async () => void (await userEvent.keyboard('{Escape}'))],
  ])('deletes nothing on %s, back on that Delete', async (_, leave) => {
    await startEditing();
    await userEvent.click(deleteOf('Friday'));

    await leave();

    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(deleteOf('Friday'));
    expect(deletable()).toEqual(['Sunday', 'Friday', 'Christmas']);
    expect(api.deletes).toEqual([]);
    expect(undos()).toEqual([]);
  });
});

describe('PlaylistGrid: a delete', () => {
  it('takes that card off, says so with Undo, and goes on editing', async () => {
    await startEditing();

    await deletePlaylist('Friday');

    expect(await screen.findByText('Deleted “Friday”.')).toBeDefined();
    expect(undos()).toHaveLength(1);
    expect(dialog()).toBeNull();
    expect(deletable()).toEqual(['Sunday', 'Christmas']);
    expect(screen.getByText('2 playlists')).toBeDefined();
    expect(done()).not.toBeNull();
    expect(api.deletes).toEqual(['fri']);
  });

  it('is made again by Undo, whole and in its old spot', async () => {
    await startEditing();
    await deletePlaylist('Friday');

    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(deletable()).toEqual(['Sunday', 'Friday', 'Christmas'])
    );
    expect(api.restores).toEqual([FRIDAY]);
    expect(api.stored('fri')).toEqual(FRIDAY);
    expect(screen.getByText('3 playlists')).toBeDefined();
    expect(undos()).toEqual([]);
  });

  it('takes a standing Undo off at once, and raises its own', async () => {
    await startEditing();
    await deletePlaylist('Friday');
    await screen.findByText('Deleted “Friday”.');
    api.hold();

    await deletePlaylist('Sunday');

    expect(undos()).toEqual([]);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(await screen.findByText('Deleted “Sunday”.')).toBeDefined();
    expect(undos()).toHaveLength(1);
    await userEvent.click(undos()[0]);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    await waitFor(() => expect(deletable()).toEqual(['Sunday', 'Christmas']));
  });

  it('that is refused leaves the card, and offers no Undo', async () => {
    await startEditing();
    api.hold();
    await deletePlaylist('Friday');
    await waitFor(() => expect(api.held).toHaveLength(1));

    await api.held[0].refuse();

    await waitFor(() =>
      expect(deletable()).toEqual(['Sunday', 'Friday', 'Christmas'])
    );
    expect(undos()).toEqual([]);
  });

  it('whose Undo is refused stays deleted, in silence', async () => {
    await startEditing();
    await deletePlaylist('Friday');
    const undo = await screen.findByRole('button', { name: 'Undo' });
    api.hold();
    await userEvent.click(undo);
    await waitFor(() => expect(api.held).toHaveLength(1));

    await api.held[0].refuse();

    expect(deletable()).toEqual(['Sunday', 'Christmas']);
    expect(undos()).toEqual([]);
    expect(screen.queryAllByRole('alert')).toEqual([]);
  });
});

describe('PlaylistGrid: the focus after a delete', () => {
  it.each([
    ['the next card’s Delete', 'Friday', 'Christmas'],
    ['the previous one’s after the last card', 'Christmas', 'Friday'],
  ])('goes to %s', async (_, name, heir) => {
    await startEditing();
    const user = userEvent.setup();
    deleteOf(name).focus();

    await user.keyboard('{Enter}');
    await user.tab();
    await user.tab();
    await user.keyboard('{Enter}');

    await screen.findByText(`Deleted “${name}”.`);
    await waitFor(() => expect(document.activeElement).toBe(deleteOf(heir)));
  });

  it('goes to New playlist with the only card, which takes Edit with it', async () => {
    api = fakePlaylistsApi([FRIDAY]);
    await startEditing();

    await deletePlaylist('Friday');

    expect(await screen.findByText('No playlists yet')).toBeDefined();
    expect(edit()).toBeNull();
    expect(done()).toBeNull();
    expect(screen.queryByText(HINT)).toBeNull();
    await waitFor(() =>
      expect(newPlaylists()).toContain(document.activeElement)
    );

    // Edit is over: the card comes back as one that opens.
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(opening()).toHaveLength(1));
    expect(deletable()).toEqual([]);
    expect(edit()).not.toBeNull();
  });

  it('goes to New playlist with the only card a search found', async () => {
    await startEditing('/?tab=playlists&q=fri');

    await deletePlaylist('Friday');

    expect(await screen.findByText('No playlist matches “fri”.')).toBeDefined();
    expect(edit()).toBeNull();
    expect(done()).toBeNull();
    await waitFor(() =>
      expect(newPlaylists()).toContain(document.activeElement)
    );
  });
});
