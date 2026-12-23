import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlaylistPage from './PlaylistPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import {
  notFoundResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { LocationProbe, url } from '@/test-support/LocationProbe/LocationProbe';
import { emptyPlaylistDetailJson } from '@/test-support/makePlaylist/makePlaylist';

/**
 * 89, Playlists, Phase 2 (issue #837): `/playlist/:id`, a playlist with no
 * titles: its name and the empty words; or, for one that isn't there, the
 * message that leads back to the tab.
 */

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(
        String(input) === '/api/playlists/fri'
          ? okResponse(emptyPlaylistDetailJson('fri', 'Friday family night'))
          : notFoundResponse('Playlist not found')
      )
    )
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderAt(entries: string[]) {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={entries}>
        <LocationProbe />
        <SnackbarProvider>
          <Routes>
            <Route path="/" element={<span>Library</span>} />
            <Route path="/playlist/:id" element={<PlaylistPage />} />
          </Routes>
        </SnackbarProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
}

describe('PlaylistPage: an empty playlist', () => {
  it('draws its name and says it is empty', async () => {
    renderAt(['/playlist/fri']);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Friday family night',
      })
    ).toBeDefined();
    expect(screen.getByText('Nothing in this playlist yet')).toBeDefined();
    expect(
      screen.getByText(
        'Add movies, whole series or single seasons. They play in the order you list them.'
      )
    ).toBeDefined();
  });

  it('draws no control whose mechanism is still to come', async () => {
    renderAt(['/playlist/fri']);
    await screen.findByRole('heading', { level: 1 });

    expect(screen.getAllByRole('button').map((button) => button.title)).toEqual(
      ['Back to playlists']
    );
  });

  it('goes back to the tab when it was opened by its address', async () => {
    renderAt(['/playlist/fri']);
    await screen.findByRole('heading', { level: 1 });
    const user = userEvent.setup();

    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Back to playlists' })
    );
    await user.keyboard('{Enter}');

    await waitFor(() => expect(url()).toBe('/?tab=playlists'));
  });
});

describe('PlaylistPage: a playlist that isn’t there', () => {
  it('says so and leads back to the tab', async () => {
    renderAt(['/playlist/gone']);

    expect(await screen.findByText('That playlist isn’t here')).toBeDefined();
    expect(screen.queryByText('Nothing in this playlist yet')).toBeNull();

    await userEvent.click(
      screen.getByRole('link', { name: 'Back to playlists' })
    );

    await waitFor(() => expect(url()).toBe('/?tab=playlists'));
  });
});
