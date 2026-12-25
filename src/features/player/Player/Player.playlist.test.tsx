import type { ReactNode } from 'react';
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
import PlaylistPage from '@/pages/PlaylistPage/PlaylistPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import type {
  AudioTrack,
  PlaybackRead,
  PlaylistCursor,
  QueueEntry,
} from '@/types';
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
import {
  makeEpisode,
  makeSeason,
  makeSeriesDetail,
} from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import { stubFullscreen } from '@/test-support/stubFullscreen/stubFullscreen';
import {
  paintedBackgrounds,
  paintedColour,
} from '@/test-support/paintedBackgrounds/paintedBackgrounds';
import { stubMediaElement } from '@/test-support/stubMediaElement/stubMediaElement';
import { gradientFromId } from '@/utils';

/**
 * 89, Playlists, Phase 5 (issue #842): a title played in a **Playlist**.
 *
 * The playlist and its item are in the address, the player screen reads the
 * **Playlist queue** once per sitting, apart from the opening reads, and the
 * skip pair walks it, for a movie too. The chip names the playlist and the
 * place. A playlist that can't be read plays the title as if opened by itself.
 *
 * Issue #843: the **Up next card** takes the queue's **Neighbours**, a movie's
 * too, and the end of a file starts the next title. After the last one the
 * playlist is _Finished_, and the player goes back by the **Back rule**.
 *
 * Issue #844: the player writes the **Playlist cursor**, on a title's first
 * stored **Watch tick** and on every move, and a title opens at its **Resume
 * position** whether or not it is Watched.
 *
 * Issue #845: leaving past the **Finish threshold** puts the cursor on the next
 * entry, or clears it after the last, beside the watch write; a move has
 * already decided it.
 *
 * Issue #846: with **Loop** on the Neighbours wrap, so nothing is _Finished_,
 * and a playlist of one film starts it again from its beginning.
 *
 * Issue #858: a title left before the playlist's read lands keeps its place.
 *
 * 91, Player list, Phase 3 (issue #884): _Playlist_ lists the queue over the
 * film, and choosing a row is the move _Next_ makes.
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
 * _Low Tide_, the last of it, which no queue here holds.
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
    '/api/episodes/s2e1': ok(
      makeEpisodeRead(makeEpisode(2, 1), { previous: makeEpisodeRef(1, 2) })
    ),
    '/api/movies/heat/playback': ok(PLAYBACK),
    '/api/movies/ronin/playback': ok(PLAYBACK),
    '/api/episodes/s1e1/playback': ok(PLAYBACK),
    '/api/episodes/s1e2/playback': ok(PLAYBACK),
    '/api/episodes/s2e1/playback': ok(PLAYBACK),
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
  return renderOver(<span>Playlist page</span>, ...entries);
}

/** The same, with `playlistPage` at the playlist's own address. */
function renderOver(playlistPage: ReactNode, ...entries: Entry[]) {
  return render(
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <MemoryRouter
          initialEntries={entries}
          initialIndex={entries.length - 1}
        >
          <LocationProbe />
          <div data-testid="screen">
            <Routes>
              <Route path="/" element={<span>Library</span>} />
              <Route path="/movie/:id" element={<span>Movie page</span>} />
              <Route path="/playlist/:id" element={playlistPage} />
              <Route path="/movie/:id/play" element={<PlayerPage />} />
              <Route
                path="/episode/:id/play"
                element={<PlayerPage kind="episode" />}
              />
            </Routes>
          </div>
        </MemoryRouter>
      </SnackbarProvider>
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
const S02E01_STREAM = '/api/episodes/s2e1/stream';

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

function moveTo(video: HTMLVideoElement, seconds: number) {
  video.currentTime = seconds;
  emit(video, 'timeupdate');
}

/** The file on screen runs out. */
function endFile() {
  const video = picture();
  if (video === null) {
    throw new Error('no picture to end');
  }
  moveTo(video, PLAYBACK.durationSeconds);
  emit(video, 'ended');
}

const playNow = () => screen.findByRole('button', { name: 'Play now' });
const FINISHED = 'Finished “Friday family night”.';

/** A read of the playlist that waits, and what lands it. */
function heldPlaylist(over: ReturnType<typeof reads> = {}) {
  let land: (response: Response) => void = () => undefined;
  answerWith({
    '/api/playlists/p1': () =>
      new Promise<Response>((resolve) => {
        land = resolve;
      }),
    ...over,
  });
  return { land: (response: Response) => land(response) };
}

/** The player's address, its query read as the player reads it. */
function address(): Record<string, string | null> {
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

/** Every cursor written to the playlist, in the order sent. */
const cursors = (): Array<PlaylistCursor | null> =>
  fetchMock.mock.calls
    .filter(([input]) => String(input).endsWith('/cursor'))
    .map(([input, init]) => {
      expect(String(input)).toBe('/api/playlists/p1/cursor');
      expect(init?.method).toBe('POST');
      return (
        JSON.parse(String(init?.body)) as { value: PlaylistCursor | null }
      ).value;
    });

const ON_HEAT: PlaylistCursor = { itemKey: 'movie:heat', episodeId: null };
const ON_S01E01: PlaylistCursor = { itemKey: SEASON_1, episodeId: 's1e1' };
const ON_S01E02: PlaylistCursor = { itemKey: SEASON_1, episodeId: 's1e2' };
const ON_RONIN: PlaylistCursor = { itemKey: 'movie:ronin', episodeId: null };

/** Watches to `seconds` and pauses there, which stores a **Watch tick**. */
async function watchTo(video: HTMLVideoElement, seconds: number) {
  moveTo(video, seconds);
  act(() => video.pause());
  await settle();
}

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

describe('Player in a playlist: the Up next card', () => {
  stubMediaElement();

  /** _Heat_, then S01E01 _Arrival_, then _Ronin_, with art to draw. */
  const DRAWN: QueueEntry[] = [
    movieEntry('heat', 'Heat'),
    episodeEntry(SEASON_1, 1, 1, {
      episode: makeEpisodeRef(1, 1, {
        title: 'Arrival',
        stillPath: 'harbor/S01E01-still.jpg',
      }),
    }),
    movieEntry('ronin', 'Ronin', {
      art: {
        titleId: 'ronin',
        posterPath: 'ronin/poster.jpg',
        backdropPath: 'ronin/backdrop.jpg',
      },
    }),
  ];

  /** The card: what holds its label and its two buttons. */
  async function card() {
    const actions = (await playNow()).parentElement;
    const found = actions?.parentElement?.parentElement;
    if (!found) {
      throw new Error('Play now is in no card');
    }
    return found;
  }

  it.each([
    [
      'an episode after a movie',
      HEAT,
      HEAT_STREAM,
      ['S01E01', 'Harbor & Vine · Arrival', 'harbor/S01E01-still.jpg'],
    ],
    [
      'a movie after an episode',
      S01E01,
      S01E01_STREAM,
      ['Movie', 'Ronin', 'ronin/backdrop.jpg'],
    ],
  ])(
    'shows in the last 15 seconds, naming %s',
    async (_, entry, stream, [code, title, art]) => {
      answerWith({ '/api/playlists/p1': () => okResponse(detailOf(DRAWN)) });
      renderAt(entry);
      const video = await runningOn(stream);
      moveTo(video, 2624);
      await settle();
      expect(screen.queryByText(/^Up next · in/)).toBeNull();

      moveTo(video, 2625);

      const drawn = within(await card());
      expect(drawn.getByText('Up next · in 15s')).toBeDefined();
      expect(drawn.getByText(code)).toBeDefined();
      expect(drawn.getByText(title)).toBeDefined();
      expect(
        (await card()).querySelector('img')?.getAttribute('src')
      ).toContain(art);
    }
  );

  it('draws a movie with no art on its own gradient', async () => {
    renderAt(S01E02);
    const video = await runningOn(S01E02_STREAM);

    moveTo(video, 2630);

    const painted = paintedBackgrounds(await card()).join();
    expect(painted).toContain(paintedColour(gradientFromId('ronin').g1));
  });

  it.each([
    ['a movie', HEAT, HEAT_STREAM, '/api/movies/heat', S01E01_STREAM],
    ['an episode', S01E02, S01E02_STREAM, '/api/episodes/s1e2', RONIN_STREAM],
  ])(
    'Play now marks %s left Watched and plays the next title',
    async (_, entry, stream, api, nextStream) => {
      // 200 seconds: the last 15 begin short of the Finish threshold, so the
      // watched write can only be Play now's.
      answerWith({
        [`${api}/playback`]: () =>
          okResponse({ ...PLAYBACK, durationSeconds: 200 }),
      });
      renderAt(entry);
      const video = await runningOn(stream);
      moveTo(video, 186);

      fireEvent.click(await playNow());

      await runningOn(nextStream);
      expect(navigationType()).toBe('REPLACE');
      expect(address().playlist).toBe('p1');
      const marked = fetchMock.mock.calls
        .filter(([input]) => String(input) === `${api}/watched`)
        .map(([, init]) => JSON.parse(String(init?.body)));
      expect(marked).toEqual([{ value: true }]);
    }
  );

  it.each([
    ['a movie', HEAT, HEAT_STREAM],
    ['an episode', S01E02, S01E02_STREAM],
  ])('Cancel leaves %s at its end', async (_, entry, stream) => {
    renderAt('/', entry);
    const video = await runningOn(stream);
    const before = url();
    moveTo(video, 2630);

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('button', { name: 'Play now' })).toBeNull();
    endFile();
    await settle();

    expect(url()).toBe(before);
    expect(picture()).toBe(video);
    expect(screen.queryByText(FINISHED)).toBeNull();
    expect(next().disabled).toBe(false);
  });
});

describe('Player in a playlist: the end of a file', () => {
  stubMediaElement();

  it('starts the next title by itself, film and episode alike', async () => {
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);

    const steps: [string, string, string][] = [
      [S01E01_STREAM, '/episode/s1e1/play', SEASON_1],
      [S01E02_STREAM, '/episode/s1e2/play', SEASON_1],
      [RONIN_STREAM, '/movie/ronin/play', 'movie:ronin'],
    ];
    for (const [stream, path, item] of steps) {
      endFile();
      await runningOn(stream);
      expect(address()).toEqual({ path, playlist: 'p1', item });
      expect(navigationType()).toBe('REPLACE');
    }
    expect(screen.queryByText(FINISHED)).toBeNull();
  });

  it.each([
    ['a movie', HEAT, HEAT_STREAM, S01E01_STREAM],
    ['an episode', S01E02, S01E02_STREAM, RONIN_STREAM],
  ])(
    'waits for the queue’s read after %s, then moves on',
    async (_, entry, stream, nextStream) => {
      const { land } = heldPlaylist();
      renderAt('/', entry);
      await runningOn(stream);
      const before = url();

      endFile();
      await settle();
      expect(url()).toBe(before);

      land(okResponse(detailOf(QUEUE)));

      await runningOn(nextStream);
      expect(address().playlist).toBe('p1');
    }
  );

  it('waits for the read after the last title too, then finishes', async () => {
    const { land } = heldPlaylist();
    renderAt('/playlist/p1', RONIN);
    await runningOn(RONIN_STREAM);
    endFile();
    await settle();
    expect(pathname()).toBe('/movie/ronin/play');

    land(okResponse(detailOf(QUEUE)));

    expect(await screen.findByText(FINISHED)).toBeDefined();
    await waitFor(() => expect(url()).toBe('/playlist/p1'));
  });

  it('moves an episode to its own next one when the read it waited for is refused', async () => {
    const { land } = heldPlaylist();
    renderAt('/', S01E02);
    await runningOn(S01E02_STREAM);
    endFile();
    await settle();

    land(serverErrorResponse());

    await runningOn(S02E01_STREAM);
    expect(url()).toBe('/episode/s2e1/play');
    expect(screen.queryByText(FINISHED)).toBeNull();
  });

  it('leaves a movie at its end when the read it waited for is refused', async () => {
    const { land } = heldPlaylist();
    renderAt('/', HEAT);
    await runningOn(HEAT_STREAM);
    const before = url();
    endFile();
    await settle();

    land(serverErrorResponse());
    await settle();

    expect(url()).toBe(before);
    expect(screen.queryByText(FINISHED)).toBeNull();
  });
});

describe('Player in a playlist: the last title’s end', () => {
  stubMediaElement();

  it.each([
    ['the Playlist page', '/playlist/p1'],
    ['the home', '/'],
  ])(
    'says Finished and steps back to %s, where Play was pressed',
    async (_, from) => {
      answerWith({
        '/api/playlists/p1': () =>
          okResponse(
            detailOf([movieEntry('heat', 'Heat'), movieEntry('ronin', 'Ronin')])
          ),
      });
      renderAt('/movie/heat', from, HEAT);
      await runningOn(HEAT_STREAM);
      endFile();
      await runningOn(RONIN_STREAM);

      endFile();

      await waitFor(() => expect(url()).toBe(from));
      expect(navigationType()).toBe('POP');
      expect(screen.getAllByText(FINISHED)).toHaveLength(1);
      expect(screen.getByRole('status').textContent).toContain(FINISHED);
    }
  );

  it('finishes on an episode whose show goes on', async () => {
    answerWith({
      '/api/playlists/p1': () => okResponse(detailOf(QUEUE.slice(0, 3))),
    });
    renderAt('/playlist/p1', S01E02);
    await runningOn(S01E02_STREAM);

    endFile();

    expect(await screen.findByText(FINISHED)).toBeDefined();
    await waitFor(() => expect(url()).toBe('/playlist/p1'));
  });

  it('lands on the Playlist page when nothing is behind the player', async () => {
    renderAt(RONIN);
    await runningOn(RONIN_STREAM);

    endFile();

    await waitFor(() => expect(url()).toBe('/playlist/p1'));
    expect(screen.getByText(FINISHED)).toBeDefined();
  });
});

describe('Player in a playlist: one sitting', () => {
  stubMediaElement();
  stubFullscreen();

  /** The two ways on to the next title that a sitting's choices outlive. */
  const WAYS_ON: [string, () => void][] = [
    ['Next', () => fireEvent.click(next())],
    ['the end of the file', endFile],
  ];

  it('reads the playlist once, however many titles are played', async () => {
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);
    fireEvent.click(next());
    await runningOn(S01E01_STREAM);
    fireEvent.click(next());
    await runningOn(S01E02_STREAM);

    expect(playlistReads()).toHaveLength(1);
  });

  it.each(WAYS_ON)(
    'stays in fullscreen from a film to an episode, by %s',
    async (_, goOn) => {
      renderAt(HEAT);
      await runningOn(HEAT_STREAM);
      fireEvent.click(button('Fullscreen'));
      await waitFor(() => expect(document.fullscreenElement).not.toBeNull());
      const surface = document.fullscreenElement;

      goOn();
      const video = await runningOn(S01E01_STREAM);

      expect(document.fullscreenElement).toBe(surface);
      expect(surface?.contains(video)).toBe(true);
    }
  );

  it.each(WAYS_ON)(
    'opens the next title in the audio language picked in this one, by %s',
    async (_, goOn) => {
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

      goOn();

      await runningOn(`${S01E01_STREAM}?a=2`);
    }
  );

  it.each(WAYS_ON)(
    'opens the next title with subtitles on, in the language shown in this one, by %s',
    async (_, goOn) => {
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

      goOn();

      expect(await screen.findByText('S01E01, in Spanish.')).toBeDefined();
    }
  );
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

describe('Player in a playlist: the cursor', () => {
  stubMediaElement();

  it.each([
    ['a movie', HEAT, HEAT_STREAM, '1 of 4', ON_HEAT],
    ['an episode', S01E02, S01E02_STREAM, '3 of 4', ON_S01E02],
  ])(
    'comes onto %s with its first stored tick, once',
    async (_, entry, stream, place, cursor) => {
      renderAt(entry);
      await chip(place);
      const video = await runningOn(stream);
      expect(cursors()).toEqual([]);

      await watchTo(video, 600);
      expect(cursors()).toEqual([cursor]);

      await act(() => video.play());
      await watchTo(video, 700);
      expect(cursors()).toEqual([cursor]);
    }
  );

  it('is not written when the playlist is left within 5 seconds', async () => {
    renderAt('/playlist/p1', HEAT);
    await chip('1 of 4');
    const video = await runningOn(HEAT_STREAM);
    moveTo(video, 3);

    fireEvent.click(button('Back'));
    await waitFor(() => expect(url()).toBe('/playlist/p1'));
    await settle();

    expect(cursors()).toEqual([]);
  });

  it('goes to the target of every Next and Previous', async () => {
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);

    fireEvent.click(next());
    await runningOn(S01E01_STREAM);
    press('n');
    await runningOn(S01E02_STREAM);
    fireEvent.click(next());
    await runningOn(RONIN_STREAM);
    fireEvent.click(previous());
    await runningOn(S01E02_STREAM);
    press('p');
    await runningOn(S01E01_STREAM);

    expect(cursors()).toEqual([
      ON_S01E01,
      ON_S01E02,
      ON_RONIN,
      ON_S01E02,
      ON_S01E01,
    ]);
  });

  it('names the item, so an episode held twice is told apart', async () => {
    answerWith({
      '/api/playlists/p1': () =>
        okResponse(
          detailOf([
            episodeEntry('series:harbor', 1, 1),
            episodeEntry(SEASON_1, 1, 1),
          ])
        ),
    });
    renderAt(inPlaylist('/episode/s1e1/play', 'series:harbor'));
    await chip('1 of 2');
    await runningOn(S01E01_STREAM);

    fireEvent.click(next());
    await chip('2 of 2');

    expect(cursors()).toEqual([ON_S01E01]);
  });

  it('stays on the target when the title left is stored only after the move', async () => {
    renderAt(HEAT);
    const video = await runningOn(HEAT_STREAM);
    const usual = fetchMock.getMockImplementation()!;
    let store: () => void = () => undefined;
    fetchMock.mockImplementation((input, init) =>
      String(input) === '/api/movies/heat/resume'
        ? new Promise<Response>((resolve) => {
            store = () => resolve(okResponse({ value: 600 }));
          })
        : usual(input, init)
    );
    await watchTo(video, 600);

    fireEvent.click(next());
    await runningOn(S01E01_STREAM);
    store();
    await settle();

    expect(cursors()).toEqual([ON_S01E01]);
  });

  it('comes onto a title stored before the read, once the read lands', async () => {
    const { land } = heldPlaylist();
    renderAt(HEAT);
    const video = await runningOn(HEAT_STREAM);
    await watchTo(video, 600);
    expect(cursors()).toEqual([]);

    land(okResponse(detailOf(QUEUE)));
    await chip('1 of 4');

    await waitFor(() => expect(cursors()).toEqual([ON_HEAT]));
  });

  it('goes to the next title alone when the read lands on a file that has ended', async () => {
    const { land } = heldPlaylist();
    renderAt(HEAT);
    const video = await runningOn(HEAT_STREAM);
    await watchTo(video, 600);
    await act(() => video.play());
    endFile();
    await settle();

    land(okResponse(detailOf(QUEUE)));
    await runningOn(S01E01_STREAM);

    expect(cursors()).toEqual([ON_S01E01]);
  });

  it.each([
    ['a movie', HEAT, HEAT_STREAM, S01E01_STREAM, ON_S01E01],
    ['an episode', S01E02, S01E02_STREAM, RONIN_STREAM, ON_RONIN],
  ])(
    'goes to the next title on Play now, from %s',
    async (_, entry, stream, nextStream, cursor) => {
      renderAt(entry);
      const video = await runningOn(stream);
      moveTo(video, 2630);

      fireEvent.click(await playNow());
      await runningOn(nextStream);

      expect(cursors()).toEqual([cursor]);
    }
  );

  it('goes to the next title at the end of each file, and clears after the last', async () => {
    renderAt('/playlist/p1', HEAT);
    await runningOn(HEAT_STREAM);
    const expected: Array<PlaylistCursor | null> = [];

    for (const [stream, cursor] of [
      [S01E01_STREAM, ON_S01E01],
      [S01E02_STREAM, ON_S01E02],
      [RONIN_STREAM, ON_RONIN],
    ] as const) {
      endFile();
      await runningOn(stream);
      expected.push(cursor);
      expect(cursors()).toEqual(expected);
    }

    endFile();
    await waitFor(() => expect(url()).toBe('/playlist/p1'));
    await settle();
    expect(cursors()).toEqual([...expected, null]);
  });

  it.each([
    ['outside a playlist', '/movie/heat/play'],
    ['in a playlist that is gone', HEAT],
  ])('is never written %s', async (_, entry) => {
    answerWith({
      '/api/playlists/p1': () => notFoundResponse('Playlist not found'),
    });
    renderAt(entry);
    const video = await runningOn(HEAT_STREAM);
    await watchTo(video, 600);

    endFile();
    await settle();

    expect(cursors()).toEqual([]);
  });
});

describe('Player in a playlist: the way out', () => {
  stubMediaElement();

  /** Past the **Finish threshold** of 2508, short of the **Up next card**. */
  const IN_CREDITS = 2600;

  /** Leaves by _Back_ for the page Play was pressed on. */
  async function leave() {
    fireEvent.click(button('Back'));
    await waitFor(() => expect(url()).toBe('/playlist/p1'));
    await settle();
  }

  /** The writes to one route's end, as sent. */
  const sentTo = (end: string) =>
    fetchMock.mock.calls
      .filter(([input]) => String(input).endsWith(end))
      .map(([input, init]) => ({
        to: String(input),
        value: (JSON.parse(String(init?.body)) as { value: unknown }).value,
        keepalive: init?.keepalive,
      }));

  /** Every write to `endpoint` waits from here on, and what answers them. */
  function hold(endpoint: string) {
    const usual = fetchMock.getMockImplementation()!;
    const waiting: Array<() => void> = [];
    fetchMock.mockImplementation((input, init) =>
      String(input) === endpoint
        ? new Promise<Response>((resolve) => {
            waiting.push(() => resolve(okResponse({ value: 600 })));
          })
        : usual(input, init)
    );
    return { answer: () => waiting.forEach((one) => one()) };
  }

  it.each([
    ['a movie', HEAT, HEAT_STREAM, '1 of 4', ON_S01E01],
    ['an episode', S01E02, S01E02_STREAM, '3 of 4', ON_RONIN],
  ])(
    'puts the cursor on the next title when %s is left in its credits',
    async (_, entry, stream, place, cursor) => {
      renderAt('/playlist/p1', entry);
      await chip(place);
      moveTo(await runningOn(stream), IN_CREDITS);

      await leave();

      expect(cursors()).toEqual([cursor]);
    }
  );

  it('leaves it on a title stored before the read, when left before it too', async () => {
    heldPlaylist();
    renderAt('/playlist/p1', HEAT);
    await watchTo(await runningOn(HEAT_STREAM), 600);
    expect(cursors()).toEqual([]);

    await leave();

    expect(cursors()).toEqual([ON_HEAT]);
  });

  it('moves it on from a title it had already come onto', async () => {
    renderAt('/playlist/p1', HEAT);
    await chip('1 of 4');
    await watchTo(await runningOn(HEAT_STREAM), IN_CREDITS);
    expect(cursors()).toEqual([ON_HEAT]);

    await leave();

    expect(cursors()).toEqual([ON_HEAT, ON_S01E01]);
  });

  it('clears it in silence when the last title is left in its credits', async () => {
    renderAt('/playlist/p1', RONIN);
    await chip('4 of 4');
    moveTo(await runningOn(RONIN_STREAM), IN_CREDITS);

    await leave();

    expect(cursors()).toEqual([null]);
    expect(screen.queryByText(FINISHED)).toBeNull();
  });

  it('says nothing of a title opened in its credits and left at once', async () => {
    answerWith({
      '/api/movies/heat': () =>
        okResponse(
          makeMovie({
            id: 'heat',
            title: 'Heat',
            status: 'in-progress',
            resumePositionSeconds: IN_CREDITS,
          })
        ),
    });
    renderAt('/playlist/p1', HEAT);
    await chip('1 of 4');
    const video = await runningOn(HEAT_STREAM);
    expect(video.currentTime).toBe(IN_CREDITS);
    moveTo(video, IN_CREDITS + 3);

    await leave();

    expect(cursors()).toEqual([]);
  });

  it.each<[string, () => void, string, PlaylistCursor]>([
    ['Next', () => fireEvent.click(next()), S01E02_STREAM, ON_S01E02],
    ['Previous', () => fireEvent.click(previous()), HEAT_STREAM, ON_HEAT],
  ])(
    'leaves the cursor to %s, pressed in the credits',
    async (_, move, stream, cursor) => {
      renderAt('/playlist/p1', S01E01);
      await chip('2 of 4');
      moveTo(await runningOn(S01E01_STREAM), IN_CREDITS);

      move();
      await runningOn(stream);
      expect(sentTo('/s1e1/watched')).toHaveLength(1);
      expect(cursors()).toEqual([cursor]);

      await leave();
      expect(cursors()).toEqual([cursor]);
    }
  );

  it.each([
    ['a movie', HEAT, HEAT_STREAM, ON_S01E01],
    ['an episode', S01E02, S01E02_STREAM, ON_RONIN],
  ])(
    'moves the cursor on at the end of %s after Cancel, once, though it stays on screen',
    async (_, entry, stream, cursor) => {
      renderAt('/playlist/p1', entry);
      const video = await runningOn(stream);
      moveTo(video, 2630);
      fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
      expect(cursors()).toEqual([]);

      endFile();
      await settle();
      expect(picture()).toBe(video);
      expect(cursors()).toEqual([cursor]);

      await leave();
      expect(cursors()).toEqual([cursor]);
    }
  );

  it.each<[string, number, string, PlaylistCursor]>([
    ['mid-film', 600, '/api/movies/heat/resume', ON_HEAT],
    ['in the credits', IN_CREDITS, '/api/movies/heat/watched', ON_S01E01],
  ])(
    'writes the cursor beside the watch write, with keepalive, once: left %s',
    async (_, seconds, endpoint, cursor) => {
      const { answer } = hold(endpoint);
      renderAt('/playlist/p1', HEAT);
      await chip('1 of 4');
      moveTo(await runningOn(HEAT_STREAM), seconds);

      await leave();

      const beside = [
        { to: '/api/playlists/p1/cursor', value: cursor, keepalive: true },
      ];
      expect(sentTo(endpoint)).toHaveLength(1);
      expect(sentTo('/cursor')).toEqual(beside);

      answer();
      await settle();
      expect(sentTo('/cursor')).toEqual(beside);
    }
  );

  it('writes it at once when the first tick is still unanswered', async () => {
    const { answer } = hold('/api/movies/heat/resume');
    renderAt('/playlist/p1', HEAT);
    await chip('1 of 4');
    const video = await runningOn(HEAT_STREAM);
    await watchTo(video, 600);
    expect(cursors()).toEqual([]);
    moveTo(video, 603);

    await leave();

    const onHeat = [
      { to: '/api/playlists/p1/cursor', value: ON_HEAT, keepalive: true },
    ];
    expect(sentTo('/heat/resume')).toHaveLength(1);
    expect(sentTo('/cursor')).toEqual(onHeat);

    answer();
    await settle();
    expect(sentTo('/cursor')).toEqual(onHeat);
  });

  it('writes no second cursor mid-film when it is already on the title', async () => {
    renderAt('/playlist/p1', HEAT);
    await chip('1 of 4');
    const video = await runningOn(HEAT_STREAM);
    await watchTo(video, 600);
    await act(() => video.play());
    moveTo(video, 700);

    await leave();

    expect(sentTo('/heat/resume')).toHaveLength(2);
    expect(cursors()).toEqual([ON_HEAT]);
  });

  it.each<[string, number, string, string]>([
    ['mid-film', 600, '/api/movies/heat/resume', 'Resume · 1 of 2'],
    [
      'in the credits',
      IN_CREDITS,
      '/api/movies/heat/watched',
      'Resume · 2 of 2',
    ],
  ])(
    'goes back onto a page that says Resume at once, left %s',
    async (_, seconds, endpoint, label) => {
      const queue = [movieEntry('heat', 'Heat'), movieEntry('ronin', 'Ronin')];
      answerWith({
        // The server's playlist: the cursor it was last sent.
        '/api/playlists/p1': () =>
          okResponse({
            ...playlistDetailJson(
              makePlaylist({
                items: [
                  { kind: 'movie', movieId: 'heat' },
                  { kind: 'movie', movieId: 'ronin' },
                ],
                cursor: cursors().at(-1) ?? null,
              }),
              ['Heat', 'Ronin']
            ),
            queue,
          }),
      });
      hold(endpoint);
      renderOver(<PlaylistPage />, '/playlist/p1', HEAT);
      await chip('1 of 2');
      moveTo(await runningOn(HEAT_STREAM), seconds);

      await leave();

      const play = await screen.findByRole('button', {
        name: /^(Play|Resume)/,
      });
      expect(play.textContent).toBe(label);
    }
  );

  it.each<[string, string, number, string, unknown]>([
    ['outside a playlist, mid-film', '/movie/heat/play', 600, 'resume', 600],
    [
      'outside a playlist, in the credits',
      '/movie/heat/play',
      IN_CREDITS,
      'watched',
      true,
    ],
    [
      'in a playlist that is gone, in the credits',
      HEAT,
      IN_CREDITS,
      'watched',
      true,
    ],
  ])(
    'makes the watch write alone %s',
    async (_, entry, seconds, route, value) => {
      answerWith({
        '/api/playlists/p1': () => notFoundResponse('Playlist not found'),
      });
      renderAt('/playlist/p1', entry);
      moveTo(await runningOn(HEAT_STREAM), seconds);

      await leave();

      const posted = fetchMock.mock.calls
        .filter(([, init]) => init?.method === 'POST')
        .map(([input]) => String(input));
      expect(posted).toEqual([`/api/movies/heat/${route}`]);
      expect(sentTo(`/heat/${route}`)).toEqual([
        { to: `/api/movies/heat/${route}`, value, keepalive: true },
      ]);
    }
  );
});

describe('Player in a playlist: a Watched title', () => {
  stubMediaElement();

  /** _Heat_ and S01E01, both Watched, and left at 11:00 since. */
  function watchedAgain() {
    answerWith({
      '/api/movies/heat': () =>
        okResponse(
          makeMovie({
            id: 'heat',
            title: 'Heat',
            watched: true,
            status: 'watched',
            resumePositionSeconds: 660,
          })
        ),
      '/api/episodes/s1e1': () =>
        okResponse(
          makeEpisodeRead({
            ...makeEpisode(1, 1, 'watched'),
            resumePositionSeconds: 660,
          })
        ),
    });
  }

  it.each([
    ['a movie', HEAT, HEAT_STREAM],
    ['an episode', S01E01, S01E01_STREAM],
  ])('opens %s at its Resume position', async (_, entry, stream) => {
    watchedAgain();
    renderAt(entry);

    const video = await runningOn(stream);

    expect(video.currentTime).toBe(660);
  });

  it.each([
    ['a movie', '/movie/heat/play', HEAT_STREAM],
    ['an episode', '/episode/s1e1/play', S01E01_STREAM],
  ])(
    'still opens %s at its beginning outside a playlist',
    async (_, entry, stream) => {
      watchedAgain();
      renderAt(entry);

      const video = await runningOn(stream);

      expect(video.currentTime).toBe(0);
    }
  );

  it('keeps the playlist and the place in the film over a reload', async () => {
    /** Where the last Watch tick left _Heat_. */
    const storedAt = (): number =>
      fetchMock.mock.calls
        .filter(([input]) => String(input) === '/api/movies/heat/resume')
        .map(
          ([, init]) =>
            (JSON.parse(String(init?.body)) as { value: number }).value
        )
        .at(-1) ?? 0;
    answerWith({
      '/api/movies/heat': () =>
        okResponse(
          makeMovie({
            id: 'heat',
            title: 'Heat',
            watched: true,
            status: 'watched',
            resumePositionSeconds: storedAt(),
          })
        ),
    });
    const { unmount } = renderAt(HEAT);
    const before = await runningOn(HEAT_STREAM);
    moveTo(before, 600);
    act(() => before.pause());
    await settle();
    const at = url();
    unmount();

    renderAt(at ?? '');
    const video = await runningOn(HEAT_STREAM);

    expect(await chip('1 of 4')).toBeDefined();
    expect(address()).toEqual({
      path: '/movie/heat/play',
      playlist: 'p1',
      item: 'movie:heat',
    });
    expect(video.currentTime).toBe(600);
  });
});

describe('Player in a playlist: Loop', () => {
  stubMediaElement();

  /** Past the **Finish threshold** of 2508, short of the **Up next card**. */
  const IN_CREDITS = 2600;

  /** The playlist `p1` with Loop on, holding `queue`. */
  const looping = (queue: QueueEntry[]) => ({
    ...detailOf(queue),
    playlist: makePlaylist({ loop: true }),
  });

  function loop(queue = QUEUE, over: ReturnType<typeof reads> = {}) {
    answerWith({
      '/api/playlists/p1': () => okResponse(looping(queue)),
      ...over,
    });
  }

  /** _Heat_ as read while it stands at `seconds`, Watched already. */
  const heatAt = (seconds: number) =>
    okResponse(
      makeMovie({
        id: 'heat',
        title: 'Heat',
        watched: true,
        status: 'watched',
        resumePositionSeconds: seconds,
      })
    );

  async function leave() {
    fireEvent.click(button('Back'));
    await waitFor(() => expect(url()).toBe('/playlist/p1'));
    await settle();
  }

  it('disables neither skip button at either end', async () => {
    loop();
    const first = renderAt(HEAT);
    await chip('1 of 4');
    expect(previous().disabled).toBe(false);
    expect(next().disabled).toBe(false);
    first.unmount();

    renderAt(RONIN);
    await chip('4 of 4');
    expect(previous().disabled).toBe(false);
    expect(next().disabled).toBe(false);
  });

  it.each<[string, () => void, () => void]>([
    [
      'the buttons',
      () => fireEvent.click(next()),
      () => fireEvent.click(previous()),
    ],
    ['n and p', () => press('n'), () => press('p')],
  ])(
    'goes from the last title to the first and back again, by %s',
    async (_, goNext, goPrevious) => {
      loop();
      renderAt(RONIN);
      await chip('4 of 4');
      await runningOn(RONIN_STREAM);

      goNext();
      await runningOn(HEAT_STREAM);
      expect(await chip('1 of 4')).toBeDefined();
      expect(address()).toEqual({
        path: '/movie/heat/play',
        playlist: 'p1',
        item: 'movie:heat',
      });
      expect(navigationType()).toBe('REPLACE');

      goPrevious();
      await runningOn(RONIN_STREAM);
      expect(await chip('4 of 4')).toBeDefined();
      expect(cursors()).toEqual([ON_HEAT, ON_RONIN]);
    }
  );

  it('offers the first title on the Up next card after the last', async () => {
    loop();
    renderAt(RONIN);
    await chip('4 of 4');
    moveTo(await runningOn(RONIN_STREAM), 2630);

    const play = await playNow();
    expect(screen.getByText('Up next · in 10s')).toBeDefined();
    expect(screen.getByText('Heat')).toBeDefined();
    fireEvent.click(play);

    await runningOn(HEAT_STREAM);
    expect(cursors()).toEqual([ON_HEAT]);
  });

  it('starts again from the first title at the end of the last, finishing nothing', async () => {
    loop();
    renderAt('/playlist/p1', RONIN);
    await chip('4 of 4');
    await runningOn(RONIN_STREAM);

    endFile();

    await runningOn(HEAT_STREAM);
    expect(await chip('1 of 4')).toBeDefined();
    expect(cursors()).toEqual([ON_HEAT]);
    expect(screen.queryByText(FINISHED)).toBeNull();
  });

  it('waits for the read after the last title, then starts again', async () => {
    const { land } = heldPlaylist();
    renderAt('/playlist/p1', RONIN);
    await runningOn(RONIN_STREAM);
    endFile();
    await settle();

    land(okResponse(looping(QUEUE)));

    await runningOn(HEAT_STREAM);
    expect(screen.queryByText(FINISHED)).toBeNull();
  });

  it.each<[string, () => void | Promise<void>]>([
    ['the end of the file', endFile],
    [
      'Play now',
      async () => {
        moveTo(picture()!, 2630);
        fireEvent.click(await playNow());
      },
    ],
    ['Next', () => fireEvent.click(next())],
    ['Previous', () => fireEvent.click(previous())],
  ])(
    'starts the one film it holds again from its beginning, every round, by %s',
    async (_, goOn) => {
      loop([movieEntry('heat', 'Heat')], {
        '/api/movies/heat': () => heatAt(660),
      });
      renderAt('/playlist/p1', HEAT);
      await chip('1 of 1');
      let playing = await runningOn(HEAT_STREAM);
      expect(playing.currentTime).toBe(660);

      for (let round = 2; round <= 3; round += 1) {
        const before = playing;
        await goOn();
        await waitFor(() => {
          expect(picture()).not.toBeNull();
          expect(picture()).not.toBe(before);
        });
        playing = await runningOn(HEAT_STREAM);
        expect(playing.currentTime).toBe(0);
        expect(address().item).toBe('movie:heat');
      }
      expect(cursors()).toEqual([ON_HEAT, ON_HEAT]);
      expect(screen.queryByText(FINISHED)).toBeNull();
    }
  );

  it('resumes a second round mid-film, though the film is Watched', async () => {
    /** Where the last Watch tick left _Heat_: the server's position. */
    const storedAt = (): number =>
      fetchMock.mock.calls
        .filter(([input]) => String(input) === '/api/movies/heat/resume')
        .map(
          ([, init]) =>
            (JSON.parse(String(init?.body)) as { value: number }).value
        )
        .at(-1) ?? 0;
    answerWith({
      '/api/movies/heat': () => heatAt(storedAt()),
      // The server's playlist: the cursor it was last sent.
      '/api/playlists/p1': () =>
        okResponse({
          ...playlistDetailJson(
            makePlaylist({
              loop: true,
              items: [
                { kind: 'movie', movieId: 'heat' },
                { kind: 'movie', movieId: 'ronin' },
              ],
              cursor: cursors().at(-1) ?? null,
            }),
            ['Heat', 'Ronin']
          ),
          queue: [movieEntry('heat', 'Heat'), movieEntry('ronin', 'Ronin')],
        }),
    });
    renderOver(<PlaylistPage />, '/playlist/p1', RONIN);
    await chip('2 of 2');
    await runningOn(RONIN_STREAM);
    endFile();
    const second = await runningOn(HEAT_STREAM);
    expect(second.currentTime).toBe(0);
    moveTo(second, 600);

    await leave();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Resume · 1 of 2' })
    );

    const video = await runningOn(HEAT_STREAM);
    expect(video.currentTime).toBe(600);
  });

  it('puts the cursor on the first title when the last is left in its credits', async () => {
    loop();
    renderAt('/playlist/p1', RONIN);
    await chip('4 of 4');
    moveTo(await runningOn(RONIN_STREAM), IN_CREDITS);

    await leave();

    expect(cursors()).toEqual([ON_HEAT]);
    expect(screen.queryByText(FINISHED)).toBeNull();
  });

  it('puts it there at the end of the last title after Cancel, which stays on screen', async () => {
    loop();
    renderAt('/playlist/p1', RONIN);
    await chip('4 of 4');
    const video = await runningOn(RONIN_STREAM);
    moveTo(video, 2630);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    endFile();
    await settle();

    expect(picture()).toBe(video);
    expect(cursors()).toEqual([ON_HEAT]);
    expect(screen.queryByText(FINISHED)).toBeNull();
  });
});

describe('Player in a playlist: the Player list', () => {
  stubMediaElement();

  const SERIES = '/api/series/harbor';
  const SHOW = {
    ...makeSeriesDetail(),
    seasons: [
      makeSeason(1, [makeEpisode(1, 1), makeEpisode(1, 2)]),
      makeSeason(2, [makeEpisode(2, 1)]),
    ],
  };

  const playlistButton = () => button('Playlist');
  const seriesReads = () =>
    fetchMock.mock.calls.filter(([input]) => String(input) === SERIES);

  async function openList(name = 'Playlist') {
    await waitFor(() => expect(button(name).disabled).toBe(false));
    fireEvent.click(button(name));
    return within(screen.getByRole('menu'));
  }

  type List = Awaited<ReturnType<typeof openList>>;
  const rowsOf = (list: List) => list.getAllByRole('menuitem');
  const labelsOf = (list: List) => rowsOf(list).map((row) => row.textContent);
  /** The places marked as playing, counted from 0. */
  const markedIn = (list: List) =>
    rowsOf(list).flatMap((row, index) =>
      row.getAttribute('aria-current') === 'true' ? [index] : []
    );

  const LABELS = [
    'Heat',
    'Harbor & Vine · S01E01',
    'Harbor & Vine · S01E02',
    'Ronin',
  ];

  it('stands disabled before Fullscreen until the playlist lands', async () => {
    const playlist = heldPlaylist();
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);
    expect(playlistButton().disabled).toBe(true);
    const row = screen.getAllByRole('button');
    expect(
      row[row.indexOf(playlistButton()) + 1].getAttribute('aria-label')
    ).toBe('Fullscreen');

    playlist.land(okResponse(detailOf(QUEUE)));

    await waitFor(() => expect(playlistButton().disabled).toBe(false));
  });

  it.each([
    ['a film', HEAT, HEAT_STREAM, 0],
    ['an episode', S01E02, S01E02_STREAM, 2],
  ])(
    'opens on %s with the queue under no heading, and reads no show',
    async (_, entry, stream, place) => {
      renderAt(entry);
      await runningOn(stream);

      const list = await openList();

      expect(labelsOf(list)).toEqual(LABELS);
      expect(list.queryAllByRole('separator')).toEqual([]);
      expect(markedIn(list)).toEqual([place]);
      expect(document.activeElement).toBe(rowsOf(list)[place]);
      expect(screen.queryByRole('button', { name: 'Episodes' })).toBeNull();
      expect(seriesReads()).toEqual([]);
    }
  );

  it('plays an episode from a film, the chip, Next and the cursor following', async () => {
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);
    const list = await openList();

    fireEvent.click(rowsOf(list)[2]);
    await runningOn(S01E02_STREAM);

    expect(navigationType()).toBe('REPLACE');
    expect(address()).toEqual({
      path: '/episode/s1e2/play',
      playlist: 'p1',
      item: SEASON_1,
    });
    expect(await chip('3 of 4')).toBeDefined();
    expect(cursors()).toEqual([ON_S01E02]);

    fireEvent.click(next());
    await runningOn(RONIN_STREAM);
    expect(cursors()).toEqual([ON_S01E02, ON_RONIN]);
    expect(seriesReads()).toEqual([]);
  });

  it('only shuts on the title playing', async () => {
    renderAt(HEAT);
    const video = await runningOn(HEAT_STREAM);
    const list = await openList();

    fireEvent.click(rowsOf(list)[0]);
    await settle();

    expect(screen.queryByRole('menu')).toBeNull();
    expect(navigationType()).toBe('POP');
    expect(cursors()).toEqual([]);
    expect(picture()).toBe(video);
  });

  it('plays the same title at its other place from its beginning', async () => {
    answerWith({
      '/api/playlists/p1': () =>
        okResponse(
          detailOf([
            episodeEntry('series:harbor', 1, 1),
            movieEntry('heat', 'Heat'),
            episodeEntry(SEASON_1, 1, 1),
          ])
        ),
      '/api/episodes/s1e1': () =>
        okResponse(
          makeEpisodeRead({
            ...makeEpisode(1, 1, 'in-progress'),
            resumePositionSeconds: 660,
          })
        ),
    });
    renderAt(S01E01);
    const first = await runningOn(S01E01_STREAM);
    expect(first.currentTime).toBe(660);
    const list = await openList();
    expect(markedIn(list)).toEqual([2]);

    fireEvent.click(rowsOf(list)[0]);
    await chip('1 of 3');
    const second = await runningOn(S01E01_STREAM);

    expect(second).not.toBe(first);
    expect(second.currentTime).toBe(0);
    expect(cursors()).toEqual([
      { itemKey: 'series:harbor', episodeId: 's1e1' },
    ]);
  });

  it('is disabled for a playlist of one title on Loop, though its pair is not', async () => {
    answerWith({
      '/api/playlists/p1': () =>
        okResponse({
          ...detailOf([movieEntry('heat', 'Heat')]),
          playlist: makePlaylist({ loop: true }),
        }),
    });
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);
    await chip('1 of 1');

    expect(next().disabled).toBe(false);
    expect(previous().disabled).toBe(false);
    expect(playlistButton().disabled).toBe(true);
  });

  it('gives an episode its show’s list when the playlist turns out gone', async () => {
    const playlist = heldPlaylist({ [SERIES]: () => okResponse(SHOW) });
    renderAt(S01E02);
    await runningOn(S01E02_STREAM);
    expect(playlistButton().disabled).toBe(true);
    expect(seriesReads()).toEqual([]);

    playlist.land(notFoundResponse('Playlist not found'));
    await screen.findByRole('button', { name: 'Episodes' });

    const list = await openList('Episodes');
    expect(labelsOf(list)).toEqual(['S01E01', 'S01E02', 'S02E01']);
    expect(markedIn(list)).toEqual([1]);
    expect(seriesReads()).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Playlist' })).toBeNull();
  });

  it('leaves a film with the pair when the playlist turns out gone', async () => {
    const playlist = heldPlaylist();
    renderAt(HEAT);
    await runningOn(HEAT_STREAM);
    expect(playlistButton().disabled).toBe(true);

    playlist.land(notFoundResponse('Playlist not found'));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Playlist' })).toBeNull()
    );
    expect(
      screen.queryByRole('button', { name: 'Next in playlist' })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Episodes' })).toBeNull();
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

  it('leaves a movie at its end, with no card and nothing said', async () => {
    renderAt('/', '/movie/heat/play');
    const video = await runningOn(HEAT_STREAM);
    moveTo(video, 2630);
    await settle();
    expect(screen.queryByRole('button', { name: 'Play now' })).toBeNull();

    endFile();
    await settle();

    expect(url()).toBe('/movie/heat/play');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('plays an episode’s own next one, and steps back after the last in silence', async () => {
    renderAt('/', '/episode/s1e2/play');
    const video = await runningOn(S01E02_STREAM);
    moveTo(video, 2630);
    expect(await playNow()).toBeDefined();

    endFile();
    await runningOn(S02E01_STREAM);
    expect(url()).toBe('/episode/s2e1/play');

    endFile();
    await waitFor(() => expect(url()).toBe('/'));
    expect(screen.queryByRole('status')).toBeNull();
  });
});
