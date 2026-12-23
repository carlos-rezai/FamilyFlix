import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlayerPage from '@/pages/PlayerPage/PlayerPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import type { Playable } from '@/types';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  makeEpisodeRead,
  makeEpisodeRef,
} from '@/test-support/makeEpisodeRead/makeEpisodeRead';
import { makeEpisode } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { stubFullscreen } from '@/test-support/stubFullscreen/stubFullscreen';
import { stubMediaElement } from '@/test-support/stubMediaElement/stubMediaElement';
import { PlayerScreen } from './PlayerScreen';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(
        String(input).endsWith('/playback')
          ? okResponse({ path: 'direct', durationSeconds: 600 })
          : okResponse(makeMovie())
      )
    )
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function screenFor(playable: Playable) {
  return (
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <MemoryRouter>
          <PlayerScreen playable={playable} />
        </MemoryRouter>
      </SnackbarProvider>
    </ThemeProvider>
  );
}

async function pictureOn(
  container: HTMLElement,
  stream: string
): Promise<HTMLVideoElement> {
  return waitFor(() => {
    const video = container.querySelector('video');
    if (video === null || video.getAttribute('src') !== stream) {
      throw new Error(`no picture on ${stream}`);
    }
    return video;
  });
}

describe('PlayerScreen', () => {
  stubMediaElement();
  stubFullscreen();

  it('sends its own surface up, around the player rather than inside it', async () => {
    const { container } = render(screenFor({ kind: 'movie', id: 'a1' }));
    const video = await pictureOn(container, '/api/movies/a1/stream');

    fireEvent.click(screen.getByRole('button', { name: 'Fullscreen' }));

    await waitFor(() =>
      expect(document.fullscreenElement).toBe(container.firstElementChild)
    );
    expect(document.fullscreenElement?.contains(video)).toBe(true);
  });

  it('keeps the same surface when it is handed something else to play', async () => {
    const { container, rerender } = render(
      screenFor({ kind: 'movie', id: 'a1' })
    );
    const first = await pictureOn(container, '/api/movies/a1/stream');
    const surface = container.firstElementChild;

    rerender(screenFor({ kind: 'movie', id: 'a2' }));

    const second = await pictureOn(container, '/api/movies/a2/stream');
    expect(second).not.toBe(first);
    expect(container.firstElementChild).toBe(surface);
    expect(surface?.contains(second)).toBe(true);
  });
});

/**
 * 86, Episode skip, Phase 2 (issue #807): a press is a **Sideways move**, so
 * the **Fullscreen surface** outlives it as it does _Play now_.
 */
describe('PlayerScreen: Next episode', () => {
  stubMediaElement();
  stubFullscreen();

  it('keeps the same surface, still filling the screen, after a press', async () => {
    const S01E01 = makeEpisodeRead(makeEpisode(1, 1), {
      next: makeEpisodeRef(1, 2),
    });
    const S01E02 = makeEpisodeRead(makeEpisode(1, 2));
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        return Promise.resolve(
          okResponse(
            url.endsWith('/playback')
              ? { path: 'direct', durationSeconds: 600, audioTracks: [] }
              : url === '/api/episodes/s1e1'
                ? S01E01
                : url === '/api/episodes/s1e2'
                  ? S01E02
                  : {}
          )
        );
      })
    );
    const { container } = render(
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <MemoryRouter initialEntries={['/episode/s1e1/play']}>
            <Routes>
              <Route
                path="/episode/:id/play"
                element={<PlayerPage kind="episode" />}
              />
            </Routes>
          </MemoryRouter>
        </SnackbarProvider>
      </ThemeProvider>
    );
    await pictureOn(container, '/api/episodes/s1e1/stream');
    const surface = container.firstElementChild;
    fireEvent.click(screen.getByRole('button', { name: 'Fullscreen' }));
    await waitFor(() => expect(document.fullscreenElement).toBe(surface));

    fireEvent.click(screen.getByRole('button', { name: 'Next episode' }));

    const second = await pictureOn(container, '/api/episodes/s1e2/stream');
    expect(container.firstElementChild).toBe(surface);
    expect(document.fullscreenElement).toBe(surface);
    expect(surface?.contains(second)).toBe(true);
  });
});
