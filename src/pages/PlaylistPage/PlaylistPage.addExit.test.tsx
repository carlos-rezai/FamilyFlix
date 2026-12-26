import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlaylistPage from './PlaylistPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { EXIT_MS } from '@/hooks/useExit/useExit';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { fakePlaylistsApi } from '@/test-support/fakePlaylistsApi/fakePlaylistsApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import { makeSeries } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { stubImage } from '@/test-support/stubImage/stubImage';

/**
 * 93, Motion, Phase 6 (issue #904): the **Add titles dialog**'s **Exit** over
 * the **Playlist page**. It leaves as it was, its tab and search with it, and
 * opened again meanwhile it is fresh: on _Movies_ with nothing searched. The
 * clock is faked, so the Exit can be looked at while it runs.
 */

stubImage();

beforeEach(() => {
  vi.useFakeTimers();
  const api = fakePlaylistsApi(
    [
      makePlaylist({
        id: 'fri',
        name: 'Friday',
        items: [{ kind: 'movie', movieId: 'heat' }],
      }),
    ],
    {},
    { 'movie:heat': { title: 'Heat', year: 1995, runtimeMinutes: 170 } }
  );
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const { pathname } = new URL(String(input), 'http://localhost');
      if (pathname === '/api/movies') {
        return Promise.resolve(
          okResponse({
            movies: [makeMovie({ id: 'heat', title: 'Heat' })],
            continueWatching: [],
          })
        );
      }
      if (pathname === '/api/series') {
        return Promise.resolve(
          okResponse({
            series: [makeSeries({ id: 'tidewater', title: 'Tidewater' })],
            episodeCount: 0,
            continueWatching: [],
          })
        );
      }
      return api.fetch(input, init);
    })
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const addTitles = () => screen.getByRole('button', { name: 'Add titles' });
const dialog = () =>
  screen.getByRole('dialog', { name: 'Add titles to “Friday”' });
const tab = (name: string) => within(dialog()).getByRole('button', { name });
const field = () => within(dialog()).getByRole<HTMLInputElement>('textbox');

/** Every card drawn, a leaving one among them, which no role query finds. */
const cards = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'));

async function openDialog() {
  addTitles().focus();
  fireEvent.click(addTitles());
  await advanceClock(0);
}

/** Opens the dialog, searches its _Series_, and closes it. */
async function searchThenClose() {
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/playlist/fri']}>
        <SnackbarProvider>
          <Routes>
            <Route path="/playlist/:id" element={<PlaylistPage />} />
          </Routes>
        </SnackbarProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
  await advanceClock(0);
  await openDialog();
  fireEvent.click(tab('Series'));
  fireEvent.change(field(), { target: { value: 'tide' } });
  await advanceClock(0);

  fireEvent.keyDown(dialog(), { key: 'Escape' });
}

describe('PlaylistPage: the Add titles dialog leaves', () => {
  it('as it was, focus already back on Add titles, then is removed', async () => {
    await searchThenClose();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(addTitles());
    expect(cards()).toHaveLength(1);
    expect(cards()[0].textContent).toContain('Add titles to “Friday”');
    expect(cards()[0].querySelector('input')?.value).toBe('tide');

    await advanceClock(EXIT_MS);
    expect(cards()).toHaveLength(0);
  });

  it('and opened again meanwhile is on Movies, nothing searched, focus in it', async () => {
    await searchThenClose();
    await advanceClock(EXIT_MS - 1);
    expect(cards()).toHaveLength(1);

    await openDialog();

    expect(cards()).toHaveLength(1);
    expect(tab('Movies').getAttribute('aria-pressed')).toBe('true');
    expect(field().value).toBe('');
    expect(field().placeholder).toBe('Search your movies');
    expect(dialog().contains(document.activeElement)).toBe(true);

    await advanceClock(EXIT_MS);
    expect(dialog()).toBe(cards()[0]);
  });
});
