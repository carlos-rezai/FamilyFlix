import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
  act,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlayerPage from '@/pages/PlayerPage/PlayerPage';
import { theme } from '@/styles/theme';
import type { AudioTrack, PlaybackRead, QueueEntry } from '@/types';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import {
  LocationProbe,
  navigationType,
  pathname,
  search,
  url,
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
  makePlaylist,
  playlistDetailJson,
} from '@/test-support/makePlaylist/makePlaylist';
import {
  episodeEntry,
  movieEntry,
} from '@/test-support/makeQueueEntry/makeQueueEntry';
import { makeEpisode } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import { stubFullscreen } from '@/test-support/stubFullscreen/stubFullscreen';
import { stubMediaElement } from '@/test-support/stubMediaElement/stubMediaElement';

/**
 * 89, Playlists, Phase 5 (issue #842): a title played in a **Playlist**.
 *
 * The playlist and its item are in the address, the player screen reads the
 * **Playlist queue** once per sitting, apart from the opening reads, and the
 * skip pair walks it, for a movie too. The chip names the playlist and the
 * place. A playlist that can't be read plays the title as if opened by itself.
 *
 * Rendered through `PlayerPage`, so that a press is a real change of route.
 */

const track = (index: number, language: string): AudioTrack => ({
  index,
  language,
  label: language,
  fileDefault: index === 0,
  path: 'direct',
});

/** 44 minutes, in English alone. */
const PLAYBACK: PlaybackRead = {
  path: 'direct',
  durationSeconds: 2640,
  audioTracks: [track(0, 'English')],
};

const SEASON_1 = 'season:harbor:1';

/** _Heat_, season 1 of _Harbor & Vine_, then _Ronin_. */
const QUEUE: QueueEntry[] = [
  movieEntry('heat', 'Heat'),
  episodeEntry(SEASON_1, 1, 1),
  episodeEntry(SEASON_1, 1, 2),
  movieEntry('ronin', 'Ronin'),
];

const detailOf = (queue: QueueEntry[]) => ({
  ...playlistDetailJson(makePlaylist(), []),
  queue,
});

/**
 * Every read's answer by its url. S01E02 is followed in its own show by S02E01
 * _Low Tide_, which no queue here holds.
 */
function reads(): Record<string, () => Response | Promise<Response>> {
  const ok = (body: unknown) => () => okResponse(body);
  return {
    '/api/settings': ok(makeSettings()),
    '/api/playlists/p1': ok(detailOf(QUEUE)),
    '/api/movies/heat': ok(makeMovie({ id: 'heat', title: 'Heat' })),
    '/api/movies/ronin': ok(makeMovie({ id: 'ronin', title: 'Ronin' })),
    '/api/episodes/s1e1': ok(
      makeEpisodeRead(makeEpisode(1, 1), { next: makeEpisodeRef(1, 2) })
    ),
    '/api/episodes/s1e2': ok(
      makeEpisodeRead(makeEpisode(1, 2), {
        previous: makeEpisodeRef(1, 1),
        next: makeEpisodeRef(2, 1, { title: 'Low Tide' }),
      })
    ),
    '/api/movies/heat/playback': ok(PLAYBACK),
    '/api/movies/ronin/playback': ok(PLAYBACK),
    '/api/episodes/s1e1/playback': ok(PLAYBACK),
    '/api/episodes/s1e2/playback': ok(PLAYBACK),
  };
}

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

/** Answers every read, `over`'s in place of the usual; every write is taken. */
function answerWith(over: ReturnType<typeof reads> = {}) {
  const answers = { ...reads(), ...over };
  fetchMock.mockImplementation(async (input, init) => {
    if (init?.method !== undefined && init.method !== 'GET') {
      return okResponse({ value: null });
    }
    const answer = answers[String(input)];
    if (answer === undefined) {
      throw new Error(`Unexpected request: ${String(input)}`);
    }
    return answer();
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

/** A title's address in the playlist `p1`. */
const inPlaylist = (path: string, item: string) =>
  `${path}?${new URLSearchParams({ playlist: 'p1', item })}`;

const HEAT = inPlaylist('/movie/heat/play', 'movie:heat');
const S01E01 = inPlaylist('/episode/s1e1/play', SEASON_1);
const S01E02 = inPlaylist('/episode/s1e2/play', SEASON_1);
const RONIN = inPlaylist('/movie/ronin/play', 'movie:ronin');

type Entry = string | { pathname: string; search: string; state: unknown };

/** The app's routes that matter here, opened on the last of `entries`. */
function renderAt(...entries: Entry[]) {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
        <LocationProbe />
        <div data-testid="screen">
          <Routes>
            <Route path="/" element={<span>Library</span>} />
            <Route path="/movie/:id" element={<span>Movie page</span>} />
            <Route path="/playlist/:id" element={<span>Playlist page</span>} />
            <Route path="/movie/:id/play" element={<PlayerPage />} />
            <Route
              path="/episode/:id/play"
              element={<PlayerPage kind="episode" />}
            />
          </Routes>
        </div>
      </MemoryRouter>
    </ThemeProvider>
  );
}

const picture = () => screen.getByTestId('screen').querySelector('video');

/** Let whatever is in flight settle. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** The picture once it points at `stream` and is running. */
async function runningOn(stream: string): Promise<HTMLVideoElement> {
  const video = await waitFor(() => {
    const found = picture();
    if (found === null || found.getAttribute('src') !== stream) {
      throw new Error(`no picture on ${stream}`);
    }
    expect(found.paused).toBe(false);
    return found;
  });
  await settle();
  return video;
}

const HEAT_STREAM = '/api/movies/heat/stream';
const RONIN_STREAM = '/api/movies/ronin/stream';
const S01E01_STREAM = '/api/episodes/s1e1/stream';
const S01E02_STREAM = '/api/episodes/s1e2/stream';

const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name });
const previous = () => button('Previous in playlist');
const next = () => button('Next in playlist');

const chip = (place: string) =>
  screen.findByText(`Friday family night · ${place}`);
const anyChip = () => screen.queryByText(/Friday family night/);

function press(key: string) {
  act(() => {
    fireEvent.keyDown(window, { key });
  });
}

function emit(video: HTMLVideoElement, type: string) {
  act(() => {
    video.dispatchEvent(new Event(type));
  });
}

/** The player's address, its query read as the player reads it. */
function address() {
  return {
    path: pathname(),
    ...Object.fromEntries(new URLSearchParams(search() ?? '')),
  };
}

/** Every read of the playlist. */
const playlistReads = () =>
  fetchMock.mock.calls.filter(
    ([input]) => String(input) === '/api/playlists/p1'
  );

describe('Player in a playlist: the chip', () => {
  stubMediaElement();

  it.each([
    ['a movie', HEAT, '1 of 4', 'Heat'],
    ['an episode', S01E02, '3 of 4', /S01E02/],
  ])(
    'names the playlist and the place before the title of %s',
    async (_, entry, place, title) => {
      renderAt(entry);

      const label = await chip(place);

      expect(comesBefore(label, await screen.findByText(title))).toBe(true);
    }
  );

  it('tells an episode in its series from the same one in its season', async () => {
    answerWith({
      '/api/playlists/p1': () =>
        okResponse(
          detailOf([
            episodeEntry('series:harbor', 1, 1),
            movieEntry('heat', 'Heat'),
            episodeEntry(SEASON_1, 1, 1),
          ])
        ),
    });
    const { unmount } = renderAt(S01E01);
    expect(await chip('3 of 3')).toBeDefined();
    unmount();

    renderAt(inPlaylist('/episode/s1e1/play', 'series:harbor'));
    expect(await chip('1 of 3')).toBeDefined();
  });
});

describe('Player in a playlist: Previous and Next', () => {
  stubMediaElement();

  it('walks the queue forward by replaces, film and episode alike', async () => {
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);

    const steps: [string, string, string, string][] = [
      [S01E01_STREAM, '/episode/s1e1/play', SEASON_1, '2 of 4'],
      [S01E02_STREAM, '/episode/s1e2/play', SEASON_1, '3 of 4'],
      [RONIN_STREAM, '/movie/ronin/play', 'movie:ronin', '4 of 4'],
    ];
    for (const [stream, path, item, place] of steps) {
      fireEvent.click(next());
      await runningOn(stream);
      expect(address()).toEqual({ path, playlist: 'p1', item });
      expect(navigationType()).toBe('REPLACE');
      expect(await chip(place)).toBeDefined();
    }
  });

  it('walks it back', async () => {
    renderAt(RONIN);
    await runningOn(RONIN_STREAM);

    for (const [stream, path, item] of [
      [S01E02_STREAM, '/episode/s1e2/play', SEASON_1],
      [S01E01_STREAM, '/episode/s1e1/play', SEASON_1],
      [HEAT_STREAM, '/movie/heat/play', 'movie:heat'],
    ]) {
      fireEvent.click(previous());
      await runningOn(stream);
      expect(address()).toEqual({ path, playlist: 'p1', item });
      expect(navigationType()).toBe('REPLACE');
    }
  });

  it('is disabled at each end of the queue, whatever the show has beyond it', async () => {
    answerWith({
      '/api/playlists/p1': () => okResponse(detailOf(QUEUE.slice(0, 3))),
    });
    const first = renderAt(HEAT);
    await chip('1 of 3');
    expect(previous().disabled).toBe(true);
    expect(next().disabled).toBe(false);
    first.unmount();

    renderAt(S01E02);
    await chip('3 of 3');
    expect(previous().disabled).toBe(false);
    expect(next().disabled).toBe(true);
  });

  it('moves on n and p as the buttons do, from a movie too', async () => {
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);

    press('n');
    await runningOn(S01E01_STREAM);
    press('p');
    await runningOn(HEAT_STREAM);

    expect(address()).toEqual({
      path: '/movie/heat/play',
      playlist: 'p1',
      item: 'movie:heat',
    });
  });

  it('marks nothing Watched', async () => {
    renderAt(HEAT);
    const video = await runningOn(HEAT_STREAM);
    video.currentTime = 600;
    emit(video, 'timeupdate');

    fireEvent.click(next());
    await runningOn(S01E01_STREAM);

    const written = fetchMock.mock.calls
      .filter(([, init]) => init?.method === 'POST')
      .map(([input]) => String(input));
    expect(written).toContain('/api/movies/heat/resume');
    expect(written.filter((to) => to.endsWith('/watched'))).toEqual([]);
  });

  it.each([
    ['a movie', HEAT, HEAT_STREAM],
    ['an episode, its own neighbours known', S01E01, S01E01_STREAM],
  ])(
    'is disabled until the queue lands, while the film already plays: %s',
    async (_, entry, stream) => {
      let land: (response: Response) => void = () => undefined;
      answerWith({
        '/api/playlists/p1': () =>
          new Promise<Response>((resolve) => {
            land = resolve;
          }),
      });
      renderAt(entry);
      await runningOn(stream);

      expect(previous().disabled).toBe(true);
      expect(next().disabled).toBe(true);
      expect(anyChip()).toBeNull();
      const before = url();
      press('n');
      await settle();
      expect(url()).toBe(before);

      land(okResponse(detailOf(QUEUE)));

      await waitFor(() => expect(next().disabled).toBe(false));
      expect(anyChip()).not.toBeNull();
    }
  );

  it('works from the notice of a title whose file is missing', async () => {
    answerWith({
      '/api/episodes/s1e1/playback': () => notFoundResponse('No video file'),
    });
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);
    fireEvent.click(next());
    await screen.findByText('This film’s file is missing');
    expect(await chip('2 of 4')).toBeDefined();

    fireEvent.click(next());

    await runningOn(S01E02_STREAM);
  });

  it('never takes a series out of the playlist, by a card or by the file’s end', async () => {
    renderAt(S01E02);
    await chip('3 of 4');
    const video = await runningOn(S01E02_STREAM);

    video.currentTime = 2630;
    emit(video, 'timeupdate');
    await settle();
    expect(screen.queryByText(/Low Tide/)).toBeNull();

    emit(video, 'ended');
    await settle();
    expect(pathname()).not.toBe('/episode/s2e1/play');
  });

  // Issue #843 draws the queue's own card; until then there is none at all.
  it('offers no Up next card mid-queue, though the show’s next is the queue’s too', async () => {
    renderAt(S01E01);
    await chip('2 of 4');
    const video = await runningOn(S01E01_STREAM);

    video.currentTime = 2630;
    emit(video, 'timeupdate');
    await settle();
    expect(screen.queryByRole('button', { name: 'Play now' })).toBeNull();

    emit(video, 'ended');
    await settle();
    expect(pathname()).toBe('/episode/s1e1/play');
  });

  it('offers no Up next card at the end of the queue, though the show goes on', async () => {
    answerWith({
      '/api/playlists/p1': () => okResponse(detailOf(QUEUE.slice(0, 3))),
    });
    renderAt(S01E02);
    await chip('3 of 3');
    const video = await runningOn(S01E02_STREAM);

    video.currentTime = 2630;
    emit(video, 'timeupdate');
    await settle();

    expect(screen.queryByRole('button', { name: 'Play now' })).toBeNull();
  });
});

describe('Player in a playlist: one sitting', () => {
  stubMediaElement();
  stubFullscreen();

  it('reads the playlist once, however many titles are played', async () => {
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);
    fireEvent.click(next());
    await runningOn(S01E01_STREAM);
    fireEvent.click(next());
    await runningOn(S01E02_STREAM);

    expect(playlistReads()).toHaveLength(1);
  });

  it('stays in fullscreen from a film to an episode', async () => {
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);
    fireEvent.click(button('Fullscreen'));
    await waitFor(() => expect(document.fullscreenElement).not.toBeNull());
    const surface = document.fullscreenElement;

    fireEvent.click(next());
    const video = await runningOn(S01E01_STREAM);

    expect(document.fullscreenElement).toBe(surface);
    expect(surface?.contains(video)).toBe(true);
  });

  it('opens the next title in the audio language picked in this one', async () => {
    answerWith({
      '/api/movies/heat/playback': () =>
        okResponse({
          ...PLAYBACK,
          audioTracks: [track(0, 'English'), track(1, 'Spanish')],
        }),
      '/api/episodes/s1e1/playback': () =>
        okResponse({
          ...PLAYBACK,
          audioTracks: [
            track(0, 'English'),
            track(1, 'French'),
            track(2, 'Spanish'),
          ],
        }),
    });
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);
    fireEvent.click(button('Audio'));
    fireEvent.click(
      within(screen.getByRole('menu')).getByRole('menuitem', {
        name: 'Spanish',
      })
    );

    fireEvent.click(next());

    await runningOn(`${S01E01_STREAM}?a=2`);
  });

  it('opens the next title with subtitles on, in the language shown in this one', async () => {
    const subtitle = (id: string, language: string, position: number) => ({
      id,
      language,
      position,
      path: `${id}.srt`,
    });
    const cues = (text: string) => () =>
      okResponse([{ start: 0, end: 2640, text }]);
    answerWith({
      '/api/movies/heat': () =>
        okResponse(
          makeMovie({
            id: 'heat',
            title: 'Heat',
            subtitles: [subtitle('heat-es', 'Spanish', 0)],
          })
        ),
      '/api/movies/heat/subtitles/heat-es': cues('Heat, in Spanish.'),
      '/api/episodes/s1e1': () =>
        okResponse(
          makeEpisodeRead({
            ...makeEpisode(1, 1),
            subtitles: [
              subtitle('s1e1-en', 'English', 0),
              subtitle('s1e1-es', 'Spanish', 1),
            ],
          })
        ),
      '/api/episodes/s1e1/subtitles/s1e1-en': cues('S01E01, in English.'),
      '/api/episodes/s1e1/subtitles/s1e1-es': cues('S01E01, in Spanish.'),
    });
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);
    press('c');
    await screen.findByText('Heat, in Spanish.');

    fireEvent.click(next());

    expect(await screen.findByText('S01E01, in Spanish.')).toBeDefined();
  });
});

describe('Player in a playlist: where a title opens', () => {
  stubMediaElement();

  /** S01E01, left at 11:00, in its series and again in its season. */
  function twiceInARow() {
    answerWith({
      '/api/episodes/s1e1': () =>
        okResponse(
          makeEpisodeRead({
            ...makeEpisode(1, 1, 'in-progress'),
            resumePositionSeconds: 660,
          })
        ),
      '/api/playlists/p1': () =>
        okResponse(
          detailOf([
            movieEntry('heat', 'Heat'),
            episodeEntry('series:harbor', 1, 1),
            episodeEntry(SEASON_1, 1, 1),
          ])
        ),
    });
  }

  it('opens the next title at its Resume position', async () => {
    twiceInARow();
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);

    fireEvent.click(next());

    const video = await runningOn(S01E01_STREAM);
    expect(video.currentTime).toBe(660);
  });

  it('plays the same title again on a fresh player, from its beginning', async () => {
    twiceInARow();
    renderAt(inPlaylist('/episode/s1e1/play', 'series:harbor'));
    await chip('2 of 3');
    const first = await runningOn(S01E01_STREAM);
    expect(first.currentTime).toBe(660);

    fireEvent.click(next());
    await chip('3 of 3');
    const second = await runningOn(S01E01_STREAM);

    expect(second).not.toBe(first);
    expect(second.currentTime).toBe(0);
  });

  it('opens at its Resume position after a reload, whatever the move that led to it said', async () => {
    twiceInARow();
    const [path, query] = S01E01.split('?');
    renderAt({
      pathname: path,
      search: `?${query}`,
      state: { fromStart: true },
    });

    await chip('3 of 3');
    const video = await runningOn(S01E01_STREAM);
    expect(video.currentTime).toBe(660);
  });
});

describe('Player in a playlist: Back', () => {
  stubMediaElement();

  it('is one step to where Play was pressed, however far the queue was walked', async () => {
    renderAt('/', HEAT);
    await runningOn(HEAT_STREAM);
    fireEvent.click(next());
    await runningOn(S01E01_STREAM);
    fireEvent.click(next());
    await runningOn(S01E02_STREAM);

    fireEvent.click(button('Back'));

    await waitFor(() => expect(url()).toBe('/'));
    expect(navigationType()).toBe('POP');
  });

  it.each([
    ['a movie', HEAT, HEAT_STREAM],
    ['an episode', S01E01, S01E01_STREAM],
  ])(
    'lands on the Playlist page when nothing is behind %s',
    async (_, entry, stream) => {
      renderAt(entry);
      await runningOn(stream);

      fireEvent.click(button('Back'));

      await waitFor(() => expect(url()).toBe('/playlist/p1'));
      expect(navigationType()).toBe('PUSH');
    }
  );
});

describe('Player: a playlist that can’t be played', () => {
  stubMediaElement();

  const gone = () => notFoundResponse('Playlist not found');
  const without = (itemKey: string) => () =>
    okResponse(detailOf(QUEUE.filter((entry) => entry.itemKey !== itemKey)));

  /** The playlist was asked for, and its answer is in. */
  async function askedAndAnswered() {
    await waitFor(() => expect(playlistReads()).toHaveLength(1));
    await settle();
  }

  it.each([
    ['the playlist is gone', gone],
    ['its item is gone', without('movie:heat')],
    ['the read is refused', serverErrorResponse],
  ])('plays a movie as if opened by itself when %s', async (_, answer) => {
    answerWith({ '/api/playlists/p1': answer });
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);
    await askedAndAnswered();

    expect(anyChip()).toBeNull();
    expect(
      screen.queryByRole('button', { name: /^(Previous|Next) / })
    ).toBeNull();
    press('n');
    await settle();
    expect(pathname()).toBe('/movie/heat/play');
  });

  it.each([
    ['the playlist is gone', gone],
    ['its item is gone', without(SEASON_1)],
    ['the read is refused', serverErrorResponse],
  ])(
    'gives an episode its own neighbours and card back when %s',
    async (_, answer) => {
      answerWith({ '/api/playlists/p1': answer });
      renderAt(S01E02);
      const video = await runningOn(S01E02_STREAM);
      await askedAndAnswered();

      expect(anyChip()).toBeNull();
      expect(button('Previous episode').disabled).toBe(false);
      expect(button('Next episode').disabled).toBe(false);
      expect(
        screen.queryByRole('button', { name: 'Next in playlist' })
      ).toBeNull();

      video.currentTime = 2630;
      emit(video, 'timeupdate');
      expect(
        await screen.findByRole('button', { name: 'Play now' })
      ).toBeDefined();
    }
  );
});

describe('Player: outside a playlist', () => {
  stubMediaElement();

  it('asks for no playlist and draws no chip', async () => {
    renderAt('/episode/s1e2/play');
    await runningOn(S01E02_STREAM);

    expect(button('Next episode').disabled).toBe(false);
    expect(anyChip()).toBeNull();
    expect(playlistReads()).toEqual([]);
  });
});
