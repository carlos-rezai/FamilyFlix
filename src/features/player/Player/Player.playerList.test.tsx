import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlayerPage from '@/pages/PlayerPage/PlayerPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import type { EpisodeRead, PlaybackRead, SeriesDetail } from '@/types';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import { layerOf } from '@/test-support/layerOf/layerOf';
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
import {
  makeEpisodeRead,
  makeEpisodeRef,
} from '@/test-support/makeEpisodeRead/makeEpisodeRead';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  makeEpisode,
  makeSeason,
  makeSeriesDetail,
} from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import { stubMediaElement } from '@/test-support/stubMediaElement/stubMediaElement';

/**
 * 91, Player list, Phase 2 (issue #883).
 *
 * _Episodes_ lists the whole show over the film: read apart from the opening
 * reads, disabled until it lands, and each row but the one playing a **Sideways
 * move**. An open list holds the **Chrome** up, and works from a notice.
 *
 * Rendered through `PlayerPage`, as `Player.episodeSkip.test.tsx` is, so that a
 * choice is a real change of route.
 */

/** 44 minutes, as the file itself says. */
const FORTY_FOUR: PlaybackRead = {
  path: 'direct',
  durationSeconds: 2640,
  audioTracks: [],
};

const SERIES = '/api/series/harbor';

/** S01E01, then S01E02, then S02E03, the last. */
const READS: Record<string, EpisodeRead> = {
  s1e1: makeEpisodeRead(makeEpisode(1, 1), { next: makeEpisodeRef(1, 2) }),
  s1e2: makeEpisodeRead(makeEpisode(1, 2), {
    previous: makeEpisodeRef(1, 1),
    next: makeEpisodeRef(2, 3),
  }),
  s2e3: makeEpisodeRead(makeEpisode(2, 3), { previous: makeEpisodeRef(1, 2) }),
};

const SHOW: SeriesDetail = {
  ...makeSeriesDetail(),
  seasons: [
    makeSeason(1, [makeEpisode(1, 1), makeEpisode(1, 2)]),
    makeSeason(2, [{ ...makeEpisode(2, 3), title: 'The Auction' }]),
  ],
};

type Answer = () => Promise<Response>;

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

/** Everything plays, but for what `over` answers by its url. */
function answerWith(over: Record<string, Answer> = {}) {
  const ok = (body: unknown) => Promise.resolve(okResponse(body));
  fetchMock.mockImplementation((input) => {
    const url = String(input);
    if (over[url] !== undefined) {
      return over[url]();
    }
    if (url === SERIES) {
      return ok(SHOW);
    }
    if (url === '/api/settings') {
      return ok(makeSettings());
    }
    if (url === '/api/movies/m1') {
      return ok(makeMovie({ id: 'm1' }));
    }
    if (url.endsWith('/playback')) {
      return ok(FORTY_FOUR);
    }
    if (/\/(resume|watched)$/.test(url)) {
      return ok({ value: null });
    }
    const read = READS[url.replace('/api/episodes/', '')];
    return read === undefined
      ? Promise.reject(new Error(`Unexpected request: ${url}`))
      : ok(read);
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
function renderScreen(path = '/episode/s1e1/play') {
  return render(
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <MemoryRouter
          initialEntries={['/series/harbor/season/1', path]}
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
      </SnackbarProvider>
    </ThemeProvider>
  );
}

/** The picture once it points at `stream` and is running. */
async function runningOn(
  container: HTMLElement,
  stream: string
): Promise<HTMLVideoElement> {
  const video = await waitFor(() => {
    const found = container.querySelector('video');
    if (found === null || found.getAttribute('src') !== stream) {
      throw new Error(`no picture on ${stream}`);
    }
    expect(found.paused).toBe(false);
    return found;
  });
  // The element runs before the screen has heard it: a move made in between
  // would be where the film started playing, and nothing to write.
  await settle();
  return video;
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

/** An answer held until the test lands it. */
function held() {
  let land: (response: Response) => void = () => undefined;
  const promise = new Promise<Response>((resolve) => {
    land = resolve;
  });
  return {
    answer: () => promise,
    land: (response: Response) =>
      act(async () => {
        land(response);
        await promise;
      }),
  };
}

const S01E01_STREAM = '/api/episodes/s1e1/stream';

const episodesButton = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Episodes' });

/** The name of the button `button` stands directly before. */
function directlyBefore(button: HTMLElement): string | null {
  const row = screen.getAllByRole('button');
  return row[row.indexOf(button) + 1].getAttribute('aria-label');
}

async function openList(): Promise<HTMLElement> {
  await waitFor(() => expect(episodesButton().disabled).toBe(false));
  fireEvent.click(episodesButton());
  return screen.getByRole('menu');
}

function chooseRow(name: string) {
  fireEvent.click(screen.getByRole('menuitem', { name }));
}

const markedRows = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole('menuitem')
    .filter((item) => item.getAttribute('aria-current') === 'true');

const seriesReads = () =>
  fetchMock.mock.calls.filter(([input]) => String(input) === SERIES).length;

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

describe('Player: the Player list’s button', () => {
  stubMediaElement();

  it('stands disabled before Fullscreen from the first frame, until the show lands', async () => {
    const show = held();
    answerWith({ [SERIES]: show.answer });
    const { container } = renderScreen();

    expect(episodesButton().disabled).toBe(true);
    expect(
      comesBefore(
        screen.getByRole('button', { name: 'Mute' }),
        episodesButton()
      )
    ).toBe(true);
    expect(directlyBefore(episodesButton())).toBe('Fullscreen');
    await runningOn(container, S01E01_STREAM);
    expect(episodesButton().disabled).toBe(true);

    await show.land(okResponse(SHOW));

    expect(episodesButton().disabled).toBe(false);
  });

  it('is absent for a movie by itself, which reads no show', async () => {
    const episode = renderScreen();
    await runningOn(episode.container, S01E01_STREAM);
    expect(episodesButton()).toBeDefined();
    episode.unmount();
    await settle();
    fetchMock.mockClear();

    const movie = renderScreen('/movie/m1/play');
    await runningOn(movie.container, '/api/movies/m1/stream');

    expect(screen.queryByRole('button', { name: 'Episodes' })).toBeNull();
    expect(seriesReads()).toBe(0);
  });

  it('stays disabled for a show of one episode', async () => {
    answerWith({
      [SERIES]: () =>
        Promise.resolve(
          okResponse({
            ...SHOW,
            seasons: [makeSeason(1, [makeEpisode(1, 1)])],
          })
        ),
    });
    const { container } = renderScreen();
    await runningOn(container, S01E01_STREAM);
    await waitFor(() => expect(seriesReads()).toBe(1));
    await settle();

    expect(episodesButton().disabled).toBe(true);
  });
});

describe('Player: the show’s read', () => {
  stubMediaElement();

  it('waits for the episode’s, and is made once however long the film runs', async () => {
    const record = held();
    answerWith({ '/api/episodes/s1e1': record.answer });
    const { container } = renderScreen();
    await settle();
    expect(seriesReads()).toBe(0);

    await record.land(okResponse(READS.s1e1));
    const video = await runningOn(container, S01E01_STREAM);
    await waitFor(() => expect(seriesReads()).toBe(1));
    [10, 20, 30].forEach((seconds) => moveTo(video, seconds));
    await settle();

    expect(seriesReads()).toBe(1);
  });

  it.each<[string, Answer]>([
    ['refused', () => Promise.resolve(serverErrorResponse())],
    ['not found', () => Promise.resolve(notFoundResponse('Series not found'))],
    ['cut off', () => Promise.reject(new TypeError('Failed to fetch'))],
  ])(
    'leaves the button disabled and the film playing when it is %s',
    async (_case, answer) => {
      answerWith({ [SERIES]: answer });
      const { container } = renderScreen();
      const video = await runningOn(container, S01E01_STREAM);
      await waitFor(() => expect(seriesReads()).toBe(1));
      await settle();

      expect(episodesButton().disabled).toBe(true);
      expect(video.paused).toBe(false);
      expect(container.querySelector('video')).toBe(video);
    }
  );

  it('is made again per episode, and one landing after its player has gone is dropped', async () => {
    const first = held();
    const second = held();
    const answers = [first.answer, second.answer];
    answerWith({ [SERIES]: () => (answers.shift() ?? second.answer)() });
    const { container } = renderScreen();
    await runningOn(container, S01E01_STREAM);
    await waitFor(() => expect(seriesReads()).toBe(1));

    fireEvent.click(screen.getByRole('button', { name: 'Next episode' }));
    await expectMovedTo(container, 's1e2');
    await waitFor(() => expect(seriesReads()).toBe(2));
    await first.land(okResponse(SHOW));
    expect(episodesButton().disabled).toBe(true);

    await second.land(okResponse(SHOW));

    const menu = await openList();
    expect(markedRows(menu).map((row) => row.textContent)).toEqual(['S01E02']);
  });
});

describe('Player: choosing from the Player list', () => {
  stubMediaElement();

  it('opens under a heading per season, with focus on the episode playing', async () => {
    const { container } = renderScreen();
    await runningOn(container, S01E01_STREAM);

    const menu = await openList();

    expect(
      within(menu)
        .getAllByRole('separator')
        .map((heading) => heading.textContent)
    ).toEqual(['Season 1', 'Season 2']);
    expect(markedRows(menu).map((row) => row.textContent)).toEqual(['S01E01']);
    expect(document.activeElement).toBe(markedRows(menu)[0]);
  });

  it('plays an episode of another season by a replace, and marks nothing watched', async () => {
    const { container } = renderScreen();
    const video = await runningOn(container, S01E01_STREAM);
    moveTo(video, 600);
    await openList();

    chooseRow('S02E03 · The Auction');
    await expectMovedTo(container, 's2e3');
    await settle();

    expect(written()).toContain('/api/episodes/s1e1/resume');
    expect(written().filter((url) => url.endsWith('/watched'))).toEqual([]);
  });

  it('only shuts on the episode playing', async () => {
    const { container } = renderScreen();
    const video = await runningOn(container, S01E01_STREAM);
    await openList();

    chooseRow('S01E01');
    await settle();

    expect(screen.queryByRole('menu')).toBeNull();
    expect(navigationType()).toBe('POP');
    expect(container.querySelector('video')).toBe(video);
    expect(video.paused).toBe(false);
  });

  it('plays the next episode as usual when this one ends with the list open', async () => {
    const { container } = renderScreen();
    const video = await runningOn(container, S01E01_STREAM);
    await openList();

    act(() => {
      video.dispatchEvent(new Event('ended'));
    });

    await expectMovedTo(container, 's1e2');
  });
});

describe('Player: the Player list over the Up next card', () => {
  stubMediaElement();

  const barLayer = () =>
    layerOf(screen.getByRole('button', { name: 'Fullscreen' }));

  /** S01E01 with ten seconds left, the list open over the card. */
  async function openInTheLastSeconds() {
    const { container } = renderScreen();
    const video = await runningOn(container, S01E01_STREAM);
    moveTo(video, 2630);
    const menu = await openList();
    return {
      container,
      video,
      menu,
      card: await screen.findByRole('button', { name: 'Cancel' }),
    };
  }

  it('is drawn over the card, which stays', async () => {
    const { menu, card } = await openInTheLastSeconds();

    expect(menu.isConnected).toBe(true);
    expect(layerOf(menu)).toBe(barLayer());
    expect(barLayer()).toBeGreaterThan(layerOf(card));
  });

  it('gives the card back once it shuts, its Cancel working', async () => {
    const { card } = await openInTheLastSeconds();

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    expect(screen.queryByRole('menu')).toBeNull();
    expect(barLayer()).toBeLessThan(layerOf(card));
    fireEvent.click(card);
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });

  it('goes with its player when the file ends under it', async () => {
    const { container, video } = await openInTheLastSeconds();

    act(() => {
      video.dispatchEvent(new Event('ended'));
    });

    await expectMovedTo(container, 's1e2');
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

/** Every notice an episode can open on: its kind, its title, the answer. */
const NOTICES: [string, string, () => Response][] = [
  [
    'missing-file',
    'This film’s file is missing',
    () => notFoundResponse('No video file for episode: s1e1'),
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

describe('Player: the Player list from an episode that won’t play', () => {
  stubMediaElement();

  it.each(NOTICES)('works from the %s notice', async (_kind, title, answer) => {
    answerWith({
      '/api/episodes/s1e1/playback': () => Promise.resolve(answer()),
    });
    const { container } = renderScreen();
    await screen.findByText(title);
    await openList();

    chooseRow('S02E03 · The Auction');

    await expectMovedTo(container, 's2e3');
  });
});

describe('Player: the Chrome while the Player list is open', () => {
  stubMediaElement();

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const idleFor = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });

  async function openOverTheFilm() {
    const { container } = renderScreen();
    await runningOn(container, S01E01_STREAM);
    await openList();
  }

  it('stays up, however long the list is left', async () => {
    await openOverTheFilm();

    idleFor(10_000);

    expect(screen.getByRole('menu')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Back' })).toBeDefined();
  });

  it.each([
    [
      'Escape',
      () => fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' }),
    ],
    [
      'a press outside',
      () => fireEvent.pointerDown(screen.getByText('Harbor & Vine · S01E01')),
    ],
  ])(
    'shuts the list on %s without leaving the player, and fades again after',
    async (_case, dismiss) => {
      await openOverTheFilm();

      dismiss();

      expect(screen.queryByRole('menu')).toBeNull();
      expect(pathname()).toBe('/episode/s1e1/play');
      expect(screen.getByRole('button', { name: 'Back' })).toBeDefined();

      idleFor(3000);

      expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    }
  );
});
