import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlaylistPage from './PlaylistPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { warmArt } from '@/api/warmArt/warmArt';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import {
  makePlaylist,
  playlistDetailJson,
} from '@/test-support/makePlaylist/makePlaylist';
import { paintedBackgrounds } from '@/test-support/paintedBackgrounds/paintedBackgrounds';
import { stubImage } from '@/test-support/stubImage/stubImage';

/**
 * The **Warm start** on the **Playlist page** (issue #859): its first title's
 * **Detail backdrop** is drawn only once its picture is decoded, as the Movie,
 * Series and Season pages draw theirs. `warmArt` keeps what it warmed for the
 * life of the page, so each test names a backdrop of its own.
 */
describe('PlaylistPage: the backdrop drawn once decoded', () => {
  const images = stubImage();

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** The page of a playlist of one film, whose backdrop is `backdropPath`. */
  async function openWith(backdropPath: string) {
    const detail = playlistDetailJson(
      makePlaylist({
        id: 'fri',
        name: 'Friday family night',
        items: [{ kind: 'movie', movieId: 'm1' }],
      }),
      ['Heat'],
      [{ art: { titleId: 'm1', posterPath: null, backdropPath } }]
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(okResponse(detail)))
    );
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
    await screen.findByRole('heading', { name: 'Friday family night' });
  }

  /** How many elements paint `url` as a background. */
  const painting = (url: string) =>
    paintedBackgrounds(document.body).filter((bg) =>
      bg.includes(`url("${url}")`)
    ).length;

  /** Whether the Detail backdrop's layer paints its gradient. */
  const drawsGradient = () =>
    Array.from(document.querySelectorAll('[aria-hidden="true"]')).some((el) =>
      paintedBackgrounds(el).some((bg) => bg.includes('linear-gradient'))
    );

  it('draws the gradient alone until the backdrop is decoded, then the whole backdrop', async () => {
    const url = '/api/images/playlist-cold/backdrop.jpg';
    await openWith('playlist-cold/backdrop.jpg');

    expect(painting(url)).toBe(0);
    expect(drawsGradient()).toBe(true);

    await images.decode(url);

    expect(painting(url)).toBe(1);
  });

  it('draws a warm backdrop in the page’s first paint', async () => {
    const url = '/api/images/playlist-warm/backdrop.jpg';
    const warming = warmArt(url);
    await images.decode(url);
    await warming;

    await openWith('playlist-warm/backdrop.jpg');

    expect(painting(url)).toBe(1);
    expect(images.created(url)).toBe(1);
  });

  it('keeps the gradient alone when the backdrop fails to decode', async () => {
    const url = '/api/images/playlist-broken/backdrop.jpg';
    await openWith('playlist-broken/backdrop.jpg');

    await images.fail(url);

    expect(painting(url)).toBe(0);
    expect(drawsGradient()).toBe(true);
  });
});
