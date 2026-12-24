import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlayerPage from '@/pages/PlayerPage/PlayerPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import type { AudioTrack, EpisodeRead, Subtitle } from '@/types';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeEpisodeRead } from '@/test-support/makeEpisodeRead/makeEpisodeRead';
import {
  makeEpisode,
  makeSeason,
  makeSeriesDetail,
} from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import { stubFullscreen } from '@/test-support/stubFullscreen/stubFullscreen';
import { stubMediaElement } from '@/test-support/stubMediaElement/stubMediaElement';

/**
 * 91, Player list, Phase 2 (issue #883): a row chosen is a **Sideways move**,
 * so the **Fullscreen surface** outlives it, and what it holds for the sitting
 * goes with it: the **Audio choice**, the **Subtitle choice** and the volume.
 */

const track = (index: number, language: string): AudioTrack => ({
  index,
  language,
  label: language,
  fileDefault: index === 0,
  path: index === 0 ? 'direct' : 'remux',
});

/** S02E03's Spanish sits elsewhere than S01E01's. */
const TRACKS: Record<string, AudioTrack[]> = {
  s1e1: [track(0, 'English'), track(1, 'Spanish')],
  s2e3: [track(0, 'English'), track(1, 'French'), track(2, 'Spanish')],
};

const subtitlesOf = (id: string): Subtitle[] =>
  ['English', 'Spanish'].map((language, position) => ({
    id: `${id}-${language}`,
    language,
    position,
    path: `harbor-vine-2019/${id}.${language}.srt`,
  }));

const readOf = (season: number, number: number): EpisodeRead => {
  const episode = makeEpisode(season, number);
  return makeEpisodeRead({ ...episode, subtitles: subtitlesOf(episode.id) });
};

const READS: Record<string, unknown> = {
  '/api/settings': makeSettings(),
  '/api/series/harbor': {
    ...makeSeriesDetail(),
    seasons: [
      makeSeason(1, [makeEpisode(1, 1)]),
      makeSeason(2, [makeEpisode(2, 3)]),
    ],
  },
  '/api/episodes/s1e1': readOf(1, 1),
  '/api/episodes/s2e3': readOf(2, 3),
};

function answer(url: string): unknown {
  const playback = /^\/api\/episodes\/(\w+)\/playback$/.exec(url);
  if (playback !== null) {
    return {
      path: 'direct',
      durationSeconds: 2640,
      audioTracks: TRACKS[playback[1]],
    };
  }
  const cues = /\/subtitles\/(\w+)-(\w+)$/.exec(url);
  if (cues !== null) {
    return [{ start: 0, end: 2640, text: `${cues[1]} in ${cues[2]}.` }];
  }
  return READS[url] ?? { value: null };
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(okResponse(answer(String(input))))
    )
  );
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function pictureOn(
  container: HTMLElement,
  stream: string
): Promise<HTMLVideoElement> {
  return waitFor(() => {
    const video = container.querySelector('video');
    if (video === null || video.getAttribute('src') !== stream) {
      throw new Error(
        `no picture on ${stream}: ${video?.getAttribute('src') ?? 'none'}`
      );
    }
    return video;
  });
}

/** The player on S01E01, its picture and the show both landed. */
async function openS01E01() {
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
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return container;
}

/** Opens the menu named `menu` and chooses `row` in it. */
function choose(menu: string, row: string) {
  fireEvent.click(screen.getByRole('button', { name: menu }));
  fireEvent.click(screen.getByRole('menuitem', { name: row }));
}

describe('PlayerScreen: a choice in the Player list', () => {
  stubMediaElement();
  stubFullscreen();

  it('keeps the same surface, still filling the screen', async () => {
    const container = await openS01E01();
    const surface = container.firstElementChild;
    fireEvent.click(screen.getByRole('button', { name: 'Fullscreen' }));
    await waitFor(() => expect(document.fullscreenElement).toBe(surface));

    choose('Episodes', 'S02E03');

    const second = await pictureOn(container, '/api/episodes/s2e3/stream');
    expect(container.firstElementChild).toBe(surface);
    expect(document.fullscreenElement).toBe(surface);
    expect(surface?.contains(second)).toBe(true);
  });

  it('carries the Audio choice, the Subtitle choice and the volume over', async () => {
    const container = await openS01E01();
    choose('Subtitles', 'Spanish');
    choose('Audio', 'Spanish');
    fireEvent.click(screen.getByRole('button', { name: 'Mute' }));

    choose('Episodes', 'S02E03');

    await pictureOn(container, '/api/episodes/s2e3/stream?a=2');
    expect(await screen.findByText('s2e3 in Spanish.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Unmute' })).toBeDefined();
  });
});
