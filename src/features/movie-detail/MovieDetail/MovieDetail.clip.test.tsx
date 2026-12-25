import { describe, it, expect, vi, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { MovieDetail } from './MovieDetail';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { theme } from '@/styles/theme';
import type { Movie } from '@/types';
import { warmArt } from '@/api/warmArt/warmArt';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { paintedBackgrounds } from '@/test-support/paintedBackgrounds/paintedBackgrounds';
import { stubImage } from '@/test-support/stubImage/stubImage';
import { stubIntersectionObserver } from '@/test-support/stubIntersectionObserver/stubIntersectionObserver';
import { stubMediaElement } from '@/test-support/stubMediaElement/stubMediaElement';
import { stubResizeObserver } from '@/test-support/stubResizeObserver/stubResizeObserver';

/**
 * 92, Moving backdrop, Phase 2 (issue #892): a movie's page moves. It opens on
 * its still; 1.5 seconds later its **Backdrop clip** is asked for, and is seen
 * once it plays. With the switch off, or no clip made, the page is as it was.
 */
describe('MovieDetail: the Backdrop clip', () => {
  const images = stubImage();
  stubResizeObserver();
  stubIntersectionObserver();
  stubMediaElement();

  const CLIP_PATH = 'solo/backdrop.clip.mp4';
  const CLIP_URL = `/api/images/${CLIP_PATH}`;

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** The page of Solo, drawn, its clock stopped at the moment it opened. */
  async function openSolo(
    overrides: Partial<Movie>,
    movingBackdrop: boolean | null
  ) {
    vi.useFakeTimers();
    const movie = makeMovie({ title: 'Solo', ...overrides });
    const fetchMock = vi.fn((input: RequestInfo | URL) =>
      String(input).includes('/api/movies/')
        ? Promise.resolve(okResponse(movie))
        : Promise.reject(new Error(`Unexpected request: ${String(input)}`))
    );
    vi.stubGlobal('fetch', fetchMock);
    const page = (on: boolean | null) => (
      <MemoryRouter initialEntries={['/movie/m1']}>
        <ThemeProvider theme={theme}>
          <DisplayPreferenceContext.Provider
            value={makeDisplayPreferenceApi({ movingBackdrop: on })}
          >
            <SnackbarProvider>
              <Routes>
                <Route path="/movie/:id" element={<MovieDetail />} />
              </Routes>
            </SnackbarProvider>
          </DisplayPreferenceContext.Provider>
        </ThemeProvider>
      </MemoryRouter>
    );
    const { rerender } = render(page(movingBackdrop));
    await advanceClock(0);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Solo' })
    ).toBeTruthy();
    return { fetchMock, turn: (on: boolean) => rerender(page(on)) };
  }

  const clip = () => document.querySelector('video');

  /** Whether anything on the page names the clip, and so would fetch it. */
  const namesTheClip = () =>
    document.documentElement.outerHTML.includes(CLIP_PATH);

  const stillPainted = (url: string): boolean =>
    paintedBackgrounds(document.body).some((bg) => bg.includes(url));

  it('opens on its still, asks for the clip after 1.5 seconds, and shows it once it plays', async () => {
    const still = '/api/images/solo-opens/backdrop.jpg';
    const warming = warmArt(still);
    await images.decode(still);
    await warming;
    await openSolo(
      {
        backdropPath: 'solo-opens/backdrop.jpg',
        backdropClipPath: CLIP_PATH,
      },
      true
    );

    await advanceClock(1400);
    expect(stillPainted(still)).toBe(true);
    expect(namesTheClip()).toBe(false);

    await advanceClock(100);
    const video = clip() as HTMLVideoElement;
    expect(video?.getAttribute('src')).toBe(CLIP_URL);
    expect(window.getComputedStyle(video).opacity).toBe('0');

    fireEvent.playing(video);
    expect(window.getComputedStyle(video).opacity).toBe('1');
    expect(stillPainted(still)).toBe(true);
  });

  it('plays the clip of a movie with no Backdrop', async () => {
    await openSolo({ backdropPath: null, backdropClipPath: CLIP_PATH }, true);

    await advanceClock(1500);

    expect(clip()?.getAttribute('src')).toBe(CLIP_URL);
  });

  it('brings the still back when the switch goes off, with no read made again', async () => {
    const still = '/api/images/solo-off/backdrop.jpg';
    const warming = warmArt(still);
    await images.decode(still);
    await warming;
    const { fetchMock, turn } = await openSolo(
      { backdropPath: 'solo-off/backdrop.jpg', backdropClipPath: CLIP_PATH },
      true
    );
    await advanceClock(1500);
    expect(clip()).not.toBeNull();
    const reads = fetchMock.mock.calls.length;

    turn(false);
    await advanceClock(0);

    expect(clip()).toBeNull();
    expect(stillPainted(still)).toBe(true);
    expect(fetchMock.mock.calls.length).toBe(reads);
  });

  it.each([
    ['off', false],
    ['unread', null],
  ])('asks for nothing of the clip while the switch is %s', async (_, on) => {
    const { fetchMock } = await openSolo({ backdropClipPath: CLIP_PATH }, on);

    await advanceClock(10_000);

    expect(namesTheClip()).toBe(false);
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).includes(CLIP_PATH))
    ).toBe(false);
  });

  it('draws no video and no message for a movie with no clip', async () => {
    await openSolo({ backdropClipPath: null }, true);

    await advanceClock(10_000);

    expect(clip()).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
