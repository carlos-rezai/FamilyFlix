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
import { theme } from '@/styles/theme';
import type { EpisodeRead, PlaybackRead } from '@/types';
import {
  LocationProbe,
  navigationType,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import {
  notFoundResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makeEpisode } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import { stubMediaElement } from '@/test-support/stubMediaElement/stubMediaElement';

/**
 * 86, Episode skip, Phases 2 to 4: "Next, end to end" (issue #807),
 * "Previous" (issue #808) and "the keys" (issue #809).
 *
 * Either button makes a **Sideways move** to the **Neighbour episode** at any
 * moment: mid-episode, after _Cancel_ on the **Up next card**, and from the
 * notice of an episode that won't play. The pair is drawn from the first
 * frame, disabled until the episode's read lands and for good when it fails.
 *
 * Rendered through `PlayerPage`, as `Player.upNext.test.tsx` is, so that a
 * press is a real change of route.
 */

/** 44 minutes, as the file itself says. */
const FORTY_FOUR: PlaybackRead = {
  path: 'direct',
  durationSeconds: 2640,
  audioTracks: [],
};

/** S02E03, the first the show holds, then S02E04 and S02E05, the last. */
const READS: Record<string, EpisodeRead> = {
  s2e3: {
    episode: makeEpisode(2, 3),
    series: { id: 'harbor', title: 'Harbor & Vine' },
    previous: null,
    next: { id: 's2e4', season: 2, number: 4, title: null, stillPath: null },
  },
  s2e4: {
    episode: makeEpisode(2, 4),
    series: { id: 'harbor', title: 'Harbor & Vine' },
    previous: {
      id: 's2e3',
      season: 2,
      number: 3,
      title: null,
      stillPath: null,
    },
    next: {
      id: 's2e5',
      season: 2,
      number: 5,
      title: 'Low Tide',
      stillPath: null,
    },
  },
  s2e5: {
    episode: makeEpisode(2, 5),
    series: { id: 'harbor', title: 'Harbor & Vine' },
    previous: {
      id: 's2e4',
      season: 2,
      number: 4,
      title: null,
      stillPath: null,
    },
    next: null,
  },
};

/** How S02E04's two reads answer; everything else plays. */
interface Answers {
  record?: () => Promise<Response>;
  playback?: () => Promise<Response>;
}

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

function answerWith({
  record = () => Promise.resolve(okResponse(READS.s2e4)),
  playback = () => Promise.resolve(okResponse(FORTY_FOUR)),
}: Answers = {}) {
  fetchMock.mockImplementation((input) => {
    const url = String(input);
    switch (url) {
      case '/api/episodes/s2e4':
        return record();
      case '/api/episodes/s2e4/playback':
        return playback();
      case '/api/episodes/s2e3':
        return Promise.resolve(okResponse(READS.s2e3));
      case '/api/episodes/s2e5':
        return Promise.resolve(okResponse(READS.s2e5));
      case '/api/episodes/s2e3/playback':
      case '/api/episodes/s2e5/playback':
      case '/api/movies/m1/playback':
        return Promise.resolve(okResponse(FORTY_FOUR));
      case '/api/movies/m1':
        return Promise.resolve(okResponse(makeMovie({ id: 'm1' })));
      case '/api/settings':
        return Promise.resolve(okResponse(makeSettings()));
    }
    if (/\/(resume|watched)$/.test(url)) {
      return Promise.resolve(okResponse({ value: null }));
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

beforeEach(() => {
  fetchMock =
    vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
  vi.stubGlobal('fetch', fetchMock);
  answerWith();
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The player on `path`, over the season page it was opened from. */
function renderScreen(path = '/episode/s2e4/play') {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter
        initialEntries={['/series/harbor/season/2', path]}
        initialIndex={1}
      >
        <LocationProbe />
        <Routes>
          <Route
            path="/series/:id/season/:n"
            element={<span>Season page</span>}
          />
          <Route path="/movie/:id/play" element={<PlayerPage />} />
          <Route
            path="/episode/:id/play"
            element={<PlayerPage kind="episode" />}
          />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>
  );
}

/** The picture once it points at `stream` and is running. */
async function runningOn(
  container: HTMLElement,
  stream: string
): Promise<HTMLVideoElement> {
  return waitFor(() => {
    const video = container.querySelector('video');
    if (video === null || video.getAttribute('src') !== stream) {
      throw new Error(`no picture on ${stream}`);
    }
    expect(video.paused).toBe(false);
    return video;
  });
}

function moveTo(video: HTMLVideoElement, seconds: number) {
  video.currentTime = seconds;
  act(() => {
    video.dispatchEvent(new Event('timeupdate'));
  });
}

/** Let whatever is in flight settle. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const previousButton = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Previous episode' });
const nextButton = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Next episode' });

/** The requests that wrote something, as their URLs. */
function written(): string[] {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method?.toUpperCase() === 'POST')
    .map(([input]) => String(input));
}

async function expectMovedTo(container: HTMLElement, id: string) {
  await waitFor(() => expect(pathname()).toBe(`/episode/${id}/play`));
  expect(navigationType()).toBe('REPLACE');
  await runningOn(container, `/api/episodes/${id}/stream`);
}

const expectOnS02E05 = (container: HTMLElement) =>
  expectMovedTo(container, 's2e5');
const expectOnS02E03 = (container: HTMLElement) =>
  expectMovedTo(container, 's2e3');

describe('Player: Next episode', () => {
  stubMediaElement();

  it('plays the next episode from the middle of this one, by a replace', async () => {
    const { container } = renderScreen();
    const video = await runningOn(container, '/api/episodes/s2e4/stream');
    moveTo(video, 600);

    fireEvent.click(nextButton());

    await expectOnS02E05(container);
  });

  it('works after Cancel on the Up next card', async () => {
    const { container } = renderScreen();
    const video = await runningOn(container, '/api/episodes/s2e4/stream');
    moveTo(video, 2630);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Play now' })).toBeNull()
    );

    fireEvent.click(nextButton());

    await expectOnS02E05(container);
  });

  it('marks nothing watched: the episode left keeps its position', async () => {
    const { container } = renderScreen();
    const video = await runningOn(container, '/api/episodes/s2e4/stream');
    moveTo(video, 600);

    fireEvent.click(nextButton());
    await expectOnS02E05(container);
    await settle();

    expect(written()).toContain('/api/episodes/s2e4/resume');
    expect(written().filter((url) => url.endsWith('/watched'))).toEqual([]);
  });

  it('is disabled at the show’s last episode', async () => {
    const { container } = renderScreen('/episode/s2e5/play');
    await runningOn(container, '/api/episodes/s2e5/stream');

    expect(nextButton().disabled).toBe(true);
  });
});

describe('Player: Previous episode', () => {
  stubMediaElement();

  it('plays the episode before from the middle of this one, by a replace', async () => {
    const { container } = renderScreen();
    const video = await runningOn(container, '/api/episodes/s2e4/stream');
    moveTo(video, 600);

    fireEvent.click(previousButton());

    await expectOnS02E03(container);
  });

  it('marks nothing watched: the episode left keeps its position', async () => {
    const { container } = renderScreen();
    const video = await runningOn(container, '/api/episodes/s2e4/stream');
    moveTo(video, 600);

    fireEvent.click(previousButton());
    await expectOnS02E03(container);
    await settle();

    expect(written()).toContain('/api/episodes/s2e4/resume');
    expect(written().filter((url) => url.endsWith('/watched'))).toEqual([]);
  });

  it('is enabled at the show’s last episode, and disabled once it reaches the first', async () => {
    const { container } = renderScreen('/episode/s2e5/play');
    await runningOn(container, '/api/episodes/s2e5/stream');
    await waitFor(() => expect(previousButton().disabled).toBe(false));

    fireEvent.click(previousButton());
    await expectMovedTo(container, 's2e4');
    await waitFor(() => expect(previousButton().disabled).toBe(false));
    fireEvent.click(previousButton());
    await expectOnS02E03(container);

    await waitFor(() => expect(nextButton().disabled).toBe(false));
    expect(previousButton().disabled).toBe(true);
  });
});

/** Every notice an episode can open on: its kind, its title, the answer. */
const NOTICES: [string, string, () => Response][] = [
  [
    'missing-file',
    'This film’s file is missing',
    () => notFoundResponse('No video file for episode: s2e4'),
  ],
  [
    'unreachable',
    'Can’t reach this film’s folder',
    () =>
      new Response(JSON.stringify({ error: 'out of reach' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }),
  ],
  [
    'cannot-play',
    'This film can’t be played',
    () => okResponse({ ...FORTY_FOUR, path: 'cannot-play' }),
  ],
];

describe('Player: Next episode from an episode that won’t play', () => {
  stubMediaElement();

  it.each(NOTICES)('works from the %s notice', async (_kind, title, answer) => {
    answerWith({ playback: () => Promise.resolve(answer()) });
    const { container } = renderScreen();
    await screen.findByText(title);

    fireEvent.click(nextButton());

    await expectOnS02E05(container);
  });
});

describe('Player: Previous episode from an episode that won’t play', () => {
  stubMediaElement();

  it.each(NOTICES)('works from the %s notice', async (_kind, title, answer) => {
    answerWith({ playback: () => Promise.resolve(answer()) });
    const { container } = renderScreen();
    await screen.findByText(title);

    fireEvent.click(previousButton());

    await expectOnS02E03(container);
  });
});

describe('Player: the pair and the episode’s read', () => {
  stubMediaElement();

  it('draws both disabled until the read lands, then enables both', async () => {
    let land: (response: Response) => void = () => undefined;
    answerWith({
      record: () =>
        new Promise<Response>((resolve) => {
          land = resolve;
        }),
    });
    renderScreen();
    await settle();

    expect(previousButton().disabled).toBe(true);
    expect(nextButton().disabled).toBe(true);

    land(okResponse(READS.s2e4));

    await waitFor(() => expect(nextButton().disabled).toBe(false));
    expect(previousButton().disabled).toBe(false);
  });

  it('keeps both disabled when the read fails, with Back still working', async () => {
    answerWith({ record: () => Promise.resolve(serverErrorResponse()) });
    renderScreen();
    await settle();

    expect(previousButton().disabled).toBe(true);
    expect(nextButton().disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(pathname()).toBe('/series/harbor/season/2'));
  });

  it('draws the pair for an episode and neither for a movie', async () => {
    const episode = renderScreen();
    await runningOn(episode.container, '/api/episodes/s2e4/stream');
    expect(previousButton()).toBeDefined();
    expect(nextButton()).toBeDefined();
    episode.unmount();

    const movie = renderScreen('/movie/m1/play');
    await runningOn(movie.container, '/api/movies/m1/stream');

    expect(
      screen.queryByRole('button', { name: 'Previous episode' })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Next episode' })).toBeNull();
  });
});

describe('Player: the episode skip’s keys', () => {
  stubMediaElement();

  function press(key: string) {
    act(() => {
      fireEvent.keyDown(window, { key });
    });
  }

  it.each([
    ['n', 's2e5'],
    ['p', 's2e3'],
  ])('moves on %s as its button does, to %s', async (key, id) => {
    const { container } = renderScreen();
    const video = await runningOn(container, '/api/episodes/s2e4/stream');
    moveTo(video, 600);

    press(key);
    await expectMovedTo(container, id);
    await settle();

    expect(written()).toContain('/api/episodes/s2e4/resume');
    expect(written().filter((url) => url.endsWith('/watched'))).toEqual([]);
  });

  it('answers for an episode, and does nothing on either for a movie', async () => {
    const episode = renderScreen();
    await runningOn(episode.container, '/api/episodes/s2e4/stream');
    press('n');
    await expectOnS02E05(episode.container);
    episode.unmount();

    const movie = renderScreen('/movie/m1/play');
    const video = await runningOn(movie.container, '/api/movies/m1/stream');
    press('n');
    press('p');
    await settle();

    expect(pathname()).toBe('/movie/m1/play');
    expect(movie.container.querySelector('video')).toBe(video);
    expect(video.paused).toBe(false);
  });
});
