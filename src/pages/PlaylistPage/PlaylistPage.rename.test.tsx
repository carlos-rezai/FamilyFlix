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
import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import type { PlaylistItemRef } from '@/types';

/**
 * 89, Playlists, Phase 9 (issue #848): the **Playlist page**'s own ⋯, whose
 * _Rename_ opens the name dialog on the present name. A refused name is said
 * under the field and changes nothing. A rename takes a standing **Undo
 * notice** off, raises none, and waits its turn behind an _Undo_ still saving,
 * which writes the whole **Playlist**, its name included.
 */

const BLANK = 'Give the playlist a name.';
const TAKEN = 'You already have a playlist called that.';
const FAILED = 'Couldn’t rename the playlist. Try again.';

const HEAT: PlaylistItemRef = { kind: 'movie', movieId: 'm1' };
const RONIN: PlaylistItemRef = { kind: 'movie', movieId: 'm2' };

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

/** Opens _Friday_, of _Heat_ and _Ronin_; _Sunday_ is there beside it. */
async function openFriday() {
  api = fakePlaylistsApi(
    [
      makePlaylist({ id: 'fri', name: 'Friday', items: [HEAT, RONIN] }),
      makePlaylist({ id: 'sun', name: 'Sunday' }),
    ],
    {},
    { 'movie:m1': { title: 'Heat' }, 'movie:m2': { title: 'Ronin' } }
  );
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/playlist/fri']}>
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
const field = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Playlist name' });
const dialog = () => screen.queryByRole('dialog');
/** The page's name; hidden or not, as the dialog may stand over it. */
const heading = () =>
  screen.getByRole('heading', { level: 1, hidden: true }).textContent;
const undos = () => screen.queryAllByRole('button', { name: 'Undo' });

/** Opens the dialog from the page's ⋯. */
async function openRename() {
  await userEvent.click(more());
  await userEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
}

/** Puts `name` in the field in place of what it holds, and accepts it. */
async function accept(name: string) {
  await userEvent.clear(field());
  await userEvent.type(field(), `${name}{Enter}`);
}

async function rename(name: string) {
  await openRename();
  await accept(name);
}

/** Takes _Heat_ out by its row's ⋯. */
async function removeHeat() {
  await userEvent.click(screen.getByRole('button', { name: 'More for Heat' }));
  await userEvent.click(
    screen.getByRole('menuitem', { name: 'Remove from playlist' })
  );
}

describe('PlaylistPage: Rename', () => {
  it('opens a dialog of its own words on the present name', async () => {
    await openFriday();

    await openRename();

    const card = screen.getByRole('dialog', { name: 'Rename playlist' });
    expect(
      within(card).getByText(
        'The name shows on its card and in Continue Watching.'
      )
    ).toBeDefined();
    expect(within(card).getByRole('button', { name: 'Rename' })).toBeDefined();
    expect(field().value).toBe('Friday');
  });

  it('shows the new name, trimmed, on the page and on the card', async () => {
    await openFriday();

    await rename('  Film night ');

    await waitFor(() => expect(heading()).toBe('Film night'));
    await waitFor(() => expect(dialog()).toBeNull());
    expect(api.renames).toEqual([{ id: 'fri', name: 'Film night' }]);

    await userEvent.click(
      screen.getByRole('button', { name: 'Back to playlists' })
    );

    expect(
      await screen.findByRole('button', { name: /^Playlist “Film night”/ })
    ).toBeDefined();
    expect(screen.queryByRole('button', { name: /“Friday”/ })).toBeNull();
  });

  it('is accepted on the dialog’s Rename too, and opens again on the new name', async () => {
    await openFriday();
    await openRename();
    await userEvent.type(field(), ' night');

    await userEvent.click(screen.getByRole('button', { name: 'Rename' }));

    await waitFor(() => expect(dialog()).toBeNull());
    expect(heading()).toBe('Friday night');
    await openRename();
    expect(field().value).toBe('Friday night');
  });

  it('allows a change of capitals alone', async () => {
    await openFriday();

    await rename('FRIDAY');

    await waitFor(() => expect(heading()).toBe('FRIDAY'));
    await waitFor(() => expect(dialog()).toBeNull());
  });

  it.each(['', '   '])(
    'says a name is missing for "%s", and sends nothing',
    async (name) => {
      await openFriday();

      await rename(name);

      const sentence = await screen.findByText(BLANK);
      expect(sentence.closest('[aria-live]')).not.toBeNull();
      expect(dialog()).not.toBeNull();
      expect(heading()).toBe('Friday');
      expect(api.renames).toEqual([]);
    }
  );

  it('says a name is taken, whatever its case, and then takes another', async () => {
    await openFriday();

    await rename('sunday');

    const sentence = await screen.findByText(TAKEN);
    expect(sentence.closest('[aria-live]')).not.toBeNull();
    expect(dialog()).not.toBeNull();
    expect(heading()).toBe('Friday');

    await accept('Monday');

    await waitFor(() => expect(heading()).toBe('Monday'));
    await waitFor(() => expect(dialog()).toBeNull());
    expect(screen.queryByText(TAKEN)).toBeNull();
  });

  it('says a rename couldn’t be saved, and takes it on another try', async () => {
    await openFriday();
    api.hold();
    await rename('Film night');
    await waitFor(() => expect(api.held).toHaveLength(1));

    await api.held[0].refuse();

    const sentence = await screen.findByText(FAILED);
    expect(sentence.closest('[aria-live]')).not.toBeNull();
    expect(field().value).toBe('Film night');
    expect(heading()).toBe('Friday');

    await userEvent.type(field(), '{Enter}');
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();

    await waitFor(() => expect(dialog()).toBeNull());
    expect(heading()).toBe('Film night');
  });
});

describe('PlaylistPage: Rename and Undo', () => {
  it('raises no notice', async () => {
    await openFriday();

    await rename('Film night');

    await waitFor(() => expect(dialog()).toBeNull());
    expect(heading()).toBe('Film night');
    expect(screen.queryAllByRole('status')).toEqual([]);
    expect(undos()).toEqual([]);
  });

  it('takes a standing one off', async () => {
    await openFriday();
    await removeHeat();
    await screen.findByRole('button', { name: 'Undo' });

    await rename('Film night');

    await waitFor(() => expect(dialog()).toBeNull());
    expect(heading()).toBe('Film night');
    expect(undos()).toEqual([]);
    expect(screen.queryAllByRole('status')).toEqual([]);
  });

  it('is not overwritten by an Undo still saving when it is made', async () => {
    await openFriday();
    await removeHeat();
    const undo = await screen.findByRole('button', { name: 'Undo' });
    api.hold();
    await userEvent.click(undo);
    await waitFor(() => expect(api.held).toHaveLength(1));

    await rename('Film night');

    expect(api.held.map(({ to }) => to)).toEqual(['PUT /api/playlists/fri']);
    await api.acceptAll();
    await waitFor(() => expect(heading()).toBe('Film night'));
    expect(api.stored('fri')).toMatchObject({
      name: 'Film night',
      items: [HEAT, RONIN],
    });
    expect(
      screen.getAllByRole('listitem', { hidden: true }).map((row) => {
        const [title] = /Heat|Ronin/.exec(row.textContent ?? '') ?? [];
        return title;
      })
    ).toEqual(['Heat', 'Ronin']);
  });
});

describe('PlaylistPage: Rename by keyboard', () => {
  it('opens from the ⋯, and Escape leaves the dialog for it, renaming nothing', async () => {
    await openFriday();
    const user = userEvent.setup();
    screen.getByRole('button', { name: 'Loop' }).focus();

    await user.tab({ shift: true });
    expect(document.activeElement).toBe(more());
    await user.keyboard('{Enter}');
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Rename' })
    );
    await user.keyboard('{Enter}');
    expect(document.activeElement).toBe(field());
    await user.keyboard('x{Escape}');

    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(more());
    expect(heading()).toBe('Friday');
    expect(api.renames).toEqual([]);

    // What was typed and left is gone.
    await user.keyboard('{Enter}{Enter}');
    expect(field().value).toBe('Friday');
  });

  it('closes the ⋯ on Escape, back to it', async () => {
    await openFriday();
    const user = userEvent.setup();
    more().focus();
    await user.keyboard('{Enter}');
    expect(more().getAttribute('aria-expanded')).toBe('true');

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(more());
  });
});
