import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { SeriesDetail } from './SeriesDetail';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import type {
  Episode,
  EpisodeWatchState,
  SeasonSummary,
  Series,
  SeriesDetail as SeriesDetailPayload,
  WatchStatus,
} from '@/types';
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
import { paintedBackgrounds } from '@/test-support/paintedBackgrounds/paintedBackgrounds';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { stubImage } from '@/test-support/stubImage/stubImage';

/**
 * 22 — Series (TV), Phase 2 (issue #191): the series page's organism.
 *
 * It owns the one read — `GET /api/series/:id` — and the movie page's **Load
 * state**, and draws `page.SeriesPage`'s hero 1:1: the title, a meta line of
 * the **Year range**, the season and episode counts and **read-only** stars,
 * the genre chips, one _Resume S02E04_ / _Play S01E01_ button (inert until
 * episode playback exists), the progress line, the four-line expandable
 * synopsis, and _Created by_ / _Starring_ credits. A missing series draws the
 * movie page's not-found face.
 */

const SYNOPSIS =
  'Two families share one vineyard on a windy coast, and three summers of ' +
  'harvests, weddings and quarrels decide which of them keeps it.';

/** `ExpandableText` measures itself; jsdom does no layout, so it is told it overflows. */
const OVERFLOWING_LAYOUT = { scrollHeight: 320, clientHeight: 100 };

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

beforeEach(() => {
  for (const prop of ['scrollHeight', 'clientHeight'] as const) {
    Object.defineProperty(HTMLElement.prototype, prop, {
      configurable: true,
      get: () => OVERFLOWING_LAYOUT[prop],
    });
  }
  if (!('ResizeObserver' in globalThis)) {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {
          return undefined;
        }
        unobserve() {
          return undefined;
        }
        disconnect() {
          return undefined;
        }
      }
    );
  }

  fetchMock =
    vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  for (const prop of ['scrollHeight', 'clientHeight'] as const) {
    delete (HTMLElement.prototype as Partial<Record<typeof prop, number>>)[
      prop
    ];
  }
  vi.unstubAllGlobals();
});

function makeSeries(overrides: Partial<Series> = {}): Series {
  return {
    id: 'harbor',
    tmdbId: null,
    title: 'Harbor & Vine',
    year: 2019,
    endYear: 2023,
    synopsis: SYNOPSIS,
    creator: 'Mara Quinn',
    cast: ['Ana Vega', 'Tomas Bell'],
    rating: 8,
    isFavorite: false,
    posterPath: null,
    backdropPath: null,
    originalTitle: null,
    tmdbScore: null,
    genres: [
      { id: 'g1', name: 'Drama' },
      { id: 'g2', name: 'Comedy' },
    ],
    watched: false,
    videoQuality: null,
    createdAt: '2026-09-23T00:00:00.000Z',
    updatedAt: '2026-09-23T00:00:00.000Z',
    ...overrides,
  };
}

function makeEpisode(
  season: number,
  number: number,
  status: WatchStatus = 'unwatched'
): Episode {
  return {
    id: `s${season}e${number}`,
    seriesId: 'harbor',
    season,
    number,
    title: null,
    airDate: null,
    runtimeMinutes: null,
    videoQuality: null,
    watched: status === 'watched',
    resumePositionSeconds: status === 'in-progress' ? 600 : 0,
    status,
    videoPath: `harbor-2019/season-0${season}/e${number}.mp4`,
    videoFolderId: null,
    stillPath: null,
    sourceFile: null,
    subtitles: [],
    lastWatchedAt: null,
  };
}

/** A season of `count`: the first `watched` watched, then one part-watched if asked. */
function makeSeason(
  number: number,
  count: number,
  watched = 0,
  inProgress = false
): SeasonSummary {
  const episodes = Array.from({ length: count }, (_, index) => {
    let status: WatchStatus = 'unwatched';
    if (index < watched) {
      status = 'watched';
    } else if (index === watched && inProgress) {
      status = 'in-progress';
    }
    return makeEpisode(number, index + 1, status);
  });
  return { number, episodes, next: episodes[0] ?? null, posterPath: null };
}

/** Nobody has started it: two seasons of 10 and 12, next S01E01. */
function unstarted(series: Partial<Series> = {}): SeriesDetailPayload {
  return {
    series: makeSeries(series),
    seasons: [makeSeason(1, 10), makeSeason(2, 12)],
    next: makeEpisode(1, 1),
  };
}

/** Season 1 done, season 2 three in and part-way through E04. */
function midway(): SeriesDetailPayload {
  return {
    series: makeSeries(),
    seasons: [makeSeason(1, 10, 10), makeSeason(2, 12, 3, true)],
    next: makeEpisode(2, 4, 'in-progress'),
  };
}

/** Answer the series read with one detail; anything else is refused. */
function serve(detail: SeriesDetailPayload) {
  fetchMock.mockImplementation((input) => {
    const url = String(input);
    if (url.includes('/api/series/')) {
      return Promise.resolve(okResponse(detail));
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

function renderDetail(id = 'harbor') {
  return render(
    <MemoryRouter initialEntries={[`/series/${id}`]}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <Routes>
            <Route path="/" element={<h1>Your library</h1>} />
            <Route path="/series/:id" element={<SeriesDetail />} />
            <Route path="/series/:id/season/:n" element={<h1>Season</h1>} />
            <Route path="/episode/:id/play" element={<h1>Player</h1>} />
          </Routes>
        </SnackbarProvider>
      </ThemeProvider>
      <LocationProbe />
    </MemoryRouter>
  );
}

const findTitle = (title: string) =>
  screen.findByRole('heading', { level: 1, name: title });

/** Every lone meta separator on screen — one between each pair of segments. */
function separators() {
  return screen.queryAllByText((content) => /^[·•]$/.test(content.trim()));
}

/** Every write the page issued — there must be none from this slice. */
function writes() {
  return fetchMock.mock.calls.filter(
    ([, init]) => (init?.method ?? 'GET').toUpperCase() !== 'GET'
  );
}

describe('SeriesDetail — the series on screen', () => {
  it('loads the series named by the URL and gives it the page heading', async () => {
    serve(unstarted());

    renderDetail('harbor');

    expect(await findTitle('Harbor & Vine')).toBeDefined();
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/series/harbor');
  });

  it('renders one chip per genre', async () => {
    serve(unstarted());

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.getByText('Drama')).toBeDefined();
    expect(screen.getByText('Comedy')).toBeDefined();
  });

  it('renders the synopsis, clamped with a toggle when it overflows', async () => {
    serve(unstarted());

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.getByText(SYNOPSIS)).toBeDefined();
    expect(screen.getByRole('button', { name: /read more/i })).toBeDefined();
  });

  it('renders no synopsis block at all for a series without one', async () => {
    serve(unstarted({ synopsis: null }));

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.queryByRole('button', { name: /read more/i })).toBeNull();
  });

  it('renders Created by and Starring below the synopsis', async () => {
    serve(unstarted());

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.getByText('Created by')).toBeDefined();
    expect(screen.getByText('Mara Quinn')).toBeDefined();
    expect(screen.getByText('Starring')).toBeDefined();
    expect(screen.getByText('Ana Vega, Tomas Bell')).toBeDefined();
    expect(screen.queryByText('Director')).toBeNull();
  });

  it('omits the credits row when neither a creator nor a cast is known', async () => {
    serve(unstarted({ creator: null, cast: [] }));

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.queryByText('Created by')).toBeNull();
    expect(screen.queryByText('Starring')).toBeNull();
  });
});

/**
 * 28 — Default poster, Phase 2 (issue #255): `MovieDetail`'s rule on the
 * series page. The poster frame's caption follows whether there is a
 * **poster**: a show with a backdrop and no poster gets the captioned Default
 * poster with the **Wordmark**, the backdrop itself unbranded; a real poster is
 * never captioned and never branded.
 */
describe('SeriesDetail — the Default poster in the poster frame', () => {
  // The backdrop waits on a decode jsdom's `Image` cannot give.
  stubImage();

  it('captions a backdrop-only show’s poster frame and draws the Wordmark there', async () => {
    serve(unstarted({ posterPath: null, backdropPath: 'harbor/backdrop.jpg' }));

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.getByText('Drama · 2019–2023')).toBeDefined();
    // Once as the page heading, once as the poster's caption.
    expect(screen.getAllByText('Harbor & Vine')).toHaveLength(2);
    // One Wordmark — the poster frame's; the backdrop carries none.
    expect(screen.getAllByText('Family')).toHaveLength(1);
    expect(screen.getAllByText('Flix')).toHaveLength(1);
  });

  it('draws the Wordmark on a show with neither a poster nor a backdrop', async () => {
    serve(unstarted({ posterPath: null, backdropPath: null }));

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.getAllByText('Flix')).toHaveLength(1);
  });

  it('draws neither the caption nor the Wordmark over a real poster', async () => {
    serve(
      unstarted({
        posterPath: 'harbor/poster.jpg',
        backdropPath: 'harbor/backdrop.jpg',
      })
    );

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.queryByText('Drama · 2019–2023')).toBeNull();
    expect(screen.getAllByText('Harbor & Vine')).toHaveLength(1);
    expect(screen.queryByText('Family')).toBeNull();
    expect(screen.queryByText('Flix')).toBeNull();
  });
});

describe('SeriesDetail — the meta line', () => {
  it('reads the year range, the counts and the stars beside the title', async () => {
    serve(unstarted());

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.getByText('2019–2023')).toBeDefined();
    expect(screen.getByText('2 seasons · 22 episodes')).toBeDefined();
    expect(screen.getByText('8.0')).toBeDefined();
    expect(separators()).toHaveLength(2);
  });
});

describe('SeriesDetail — the button and the progress line', () => {
  it('offers Play S01E01 and reads Not started for a show nobody has started', async () => {
    serve(unstarted());

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.getByRole('button', { name: 'Play S01E01' })).toBeDefined();
    expect(screen.getByText('Not started')).toBeDefined();
  });

  it('names the next episode the family is part-way through', async () => {
    serve(midway());

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.getByRole('button', { name: 'Resume S02E04' })).toBeDefined();
    expect(screen.getByText('13 of 22 episodes watched')).toBeDefined();
  });

  it('reads All N episodes watched for a finished show', async () => {
    serve({
      series: makeSeries({ watched: true }),
      seasons: [makeSeason(1, 10, 10), makeSeason(2, 12, 12)],
      next: makeEpisode(1, 1, 'watched'),
    });

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.getByText('All 22 episodes watched')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Play S01E01' })).toBeDefined();
  });

  // 22 — Series (TV), Phase 4 (issue #194): the button is no longer inert.
  it('opens the player on the part-watched episode it names, as a push', async () => {
    serve(midway());

    renderDetail();
    await findTitle('Harbor & Vine');

    fireEvent.click(screen.getByRole('button', { name: 'Resume S02E04' }));

    expect(pathname()).toBe('/episode/s2e4/play');
    expect(navigationType()).toBe('PUSH');
    expect(writes()).toHaveLength(0);
  });

  it('opens the player on S01E01 for a show nobody has started', async () => {
    serve(unstarted());

    renderDetail();
    await findTitle('Harbor & Vine');

    fireEvent.click(screen.getByRole('button', { name: 'Play S01E01' }));

    expect(pathname()).toBe('/episode/s1e1/play');
  });
});

describe('SeriesDetail — the load states', () => {
  it('fills the page in while the series loads rather than flashing empty', () => {
    fetchMock.mockReturnValueOnce(new Promise<Response>(() => undefined));

    renderDetail();

    expect(screen.getByRole('status', { name: /loading/i })).toBeDefined();
    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(0);
  });

  it('draws the movie page’s not-found face, and no Retry, for a series that does not exist', async () => {
    fetchMock.mockResolvedValue(notFoundResponse());

    renderDetail('gone');

    const back = await screen.findByRole('link', { name: /back to library/i });
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();

    fireEvent.click(back);

    expect(pathname()).toBe('/');
  });

  it('offers a Retry, and no dead 404 link, when the series fails to load', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    renderDetail();

    expect(await screen.findByRole('button', { name: /retry/i })).toBeDefined();
    expect(screen.queryByRole('link', { name: /back to library/i })).toBeNull();
  });

  it('renders the series when a retry succeeds', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));

    renderDetail();

    const retry = await screen.findByRole('button', { name: /retry/i });
    serve(unstarted());
    fireEvent.click(retry);

    expect(await findTitle('Harbor & Vine')).toBeDefined();
  });
});

/**
 * 22 — Series (TV), Phase 2 (issue #192): the **Seasons grid** under the hero —
 * one `SeasonCard` per season, in order, each in its own state: the badge on a
 * finished season, the bar on one part-way through, neither on one nobody has
 * started. Opening a card goes to `/series/:id/season/:n` through `seasonPath`.
 */
describe('SeriesDetail — the Seasons grid', () => {
  /** A season's card, named for its season. */
  const seasonCard = (number: number) =>
    screen.getByRole('button', { name: new RegExp(`\\bSeason ${number}\\b`) });

  it('draws the Seasons heading and one card per season', async () => {
    serve({
      series: makeSeries(),
      seasons: [makeSeason(1, 10), makeSeason(2, 12), makeSeason(3, 8)],
      next: makeEpisode(1, 1),
    });

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(
      screen.getByRole('heading', { level: 2, name: 'Seasons' })
    ).toBeDefined();
    expect(seasonCard(1)).toBeDefined();
    expect(seasonCard(2)).toBeDefined();
    expect(seasonCard(3)).toBeDefined();
    expect(
      screen.queryAllByRole('button', { name: /\bSeason \d+\b/ })
    ).toHaveLength(3);
  });

  it('draws a season nobody has started with its episode count, and no badge or bar', async () => {
    serve(unstarted());

    renderDetail();
    await findTitle('Harbor & Vine');

    const first = seasonCard(1);
    expect(within(first).getByText('10 episodes')).toBeDefined();
    expect(within(first).queryByRole('img', { name: 'Watched' })).toBeNull();
    expect(within(first).queryByRole('progressbar')).toBeNull();
  });

  it('draws the badge on a finished season and the bar on one part-way through', async () => {
    serve(midway());

    renderDetail();
    await findTitle('Harbor & Vine');

    const done = seasonCard(1);
    expect(within(done).getByRole('img', { name: 'Watched' })).toBeDefined();
    expect(within(done).getByText('10 episodes')).toBeDefined();
    expect(within(done).queryByRole('progressbar')).toBeNull();

    // Three whole episodes of twelve: the part-watched fourth is not counted.
    const going = seasonCard(2);
    expect(within(going).getByText('3 of 12 watched')).toBeDefined();
    expect(
      within(going).getByRole('progressbar').getAttribute('aria-valuenow')
    ).toBe('25');
    expect(within(going).queryByRole('img', { name: 'Watched' })).toBeNull();
  });

  it('opens the season page when a card is pressed', async () => {
    serve(unstarted());

    renderDetail('harbor');
    await findTitle('Harbor & Vine');
    fireEvent.click(seasonCard(2));

    expect(pathname()).toBe('/series/harbor/season/2');
  });
});

/**
 * Answer the read with `detail`; answer every write with its echo, or refuse
 * it. A **Watch mark** is answered with `before`, what it changed.
 */
function serveWithSaves(
  detail: SeriesDetailPayload,
  refuse = false,
  before: EpisodeWatchState[] = []
) {
  fetchMock.mockImplementation((input, init) => {
    const url = String(input);
    const method = (init?.method ?? 'GET').toUpperCase();
    if (method !== 'GET') {
      if (refuse) {
        return Promise.resolve(serverErrorResponse());
      }
      if (url.endsWith('/watch-marks')) {
        return Promise.resolve(okResponse({ before }));
      }
      if (url.endsWith('/watch-states')) {
        return Promise.resolve(okResponse(JSON.parse(String(init?.body))));
      }
      const body = JSON.parse(String(init?.body)) as { value: unknown };
      return Promise.resolve(okResponse({ value: body.value }));
    }
    if (url.includes('/api/series/')) {
      return Promise.resolve(okResponse(detail));
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

/** Every write issued, as url and parsed body. */
function savedWrites() {
  return writes().map(([input, init]) => ({
    url: String(input),
    body: JSON.parse(String(init?.body)) as unknown,
  }));
}

/**
 * 88 (Watched edit), Phase 4 (issue #829): the check beside Play opens the
 * **Watched menu** over the whole show. Which episodes each item changes is
 * `useWatchedEdit`'s suite's to prove.
 */
describe('SeriesDetail: the Watched menu', () => {
  const MARK = 'Mark series as watched';
  const RESET = 'Reset all seasons';
  const check = () => screen.getByRole('button', { name: 'Watched' });
  const item = (name: string) => screen.getByRole('menuitem', { name });

  function choose(label: string) {
    fireEvent.click(check());
    fireEvent.click(item(label));
  }

  /** Every episode of both seasons watched. */
  const finished = (): SeriesDetailPayload => ({
    series: makeSeries({ watched: true }),
    seasons: [makeSeason(1, 10, 10), makeSeason(2, 12, 12)],
    next: makeEpisode(1, 1, 'watched'),
  });

  /** What marking `midway` watched changes: S02E04, part-way, and on. */
  const MIDWAY_BEFORE: EpisodeWatchState[] = Array.from(
    { length: 9 },
    (_, index) => ({
      id: `s2e${index + 4}`,
      watched: false,
      resumePositionSeconds: index === 0 ? 600 : 0,
      lastWatchedAt: index === 0 ? '2026-06-01T00:00:00.000Z' : null,
    })
  );

  it('hangs from the check, between Play and the heart, left-aligned', async () => {
    serveWithSaves(unstarted());
    renderDetail();
    await findTitle('Harbor & Vine');

    expect(check().getAttribute('title')).toBe('Watched');
    expect(check().getAttribute('aria-haspopup')).toBe('menu');
    expect(check().getAttribute('aria-expanded')).toBe('false');
    expect(check().getAttribute('aria-pressed')).toBeNull();
    expect(
      comesBefore(screen.getByRole('button', { name: 'Play S01E01' }), check())
    ).toBe(true);
    expect(
      comesBefore(
        check(),
        screen.getByRole('button', { name: /add to favorites/i })
      )
    ).toBe(true);

    fireEvent.click(check());

    expect(check().getAttribute('aria-expanded')).toBe('true');
    expect(resolvedStyle(screen.getByRole('menu')).left).toBe('0');
  });

  it.each([
    ['nobody has started', unstarted],
    ['part-way through', midway],
    ['finished', finished],
  ])('offers the same two items over a show %s', async (_label, detail) => {
    serveWithSaves(detail());
    renderDetail();
    await findTitle('Harbor & Vine');

    fireEvent.click(check());

    expect(
      screen.getAllByRole('menuitem').map((row) => row.textContent)
    ).toEqual([MARK, RESET]);
  });

  it('draws Reset all seasons alone as the Danger row', async () => {
    serveWithSaves(unstarted());
    renderDetail();
    await findTitle('Harbor & Vine');

    fireEvent.click(check());

    // The `danger` token, then the `text` token, as jsdom reports them.
    expect(getComputedStyle(item(RESET)).color).toBe('rgb(201, 122, 106)');
    expect(getComputedStyle(item(MARK)).color).toBe('rgb(243, 236, 224)');
  });

  it.each([
    ['fills the check over a finished show', finished, true],
    ['leaves the check bare over a show part-way through', midway, false],
  ])('%s', async (_label, detail, filled) => {
    serveWithSaves(detail());
    renderDetail();
    await findTitle('Harbor & Vine');

    expect(
      getComputedStyle(check()).backgroundColor !== 'rgba(0, 0, 0, 0)'
    ).toBe(filled);
  });

  it('marks the whole show at once, and brings it back on Undo', async () => {
    serveWithSaves(midway(), false, MIDWAY_BEFORE);
    renderDetail();
    await findTitle('Harbor & Vine');

    choose(MARK);

    expect(screen.getByText('All 22 episodes watched')).toBeDefined();
    expect(savedWrites()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        body: { ids: MIDWAY_BEFORE.map((state) => state.id), as: 'watched' },
      },
    ]);

    const notice = within(await screen.findByRole('status'));
    expect(notice.getByText('Marked 9 episodes watched.')).toBeDefined();
    fireEvent.click(notice.getByRole('button', { name: 'Undo' }));

    expect(screen.getByText('13 of 22 episodes watched')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Resume S02E04' })).toBeDefined();
    expect(savedWrites()[1]).toEqual({
      url: '/api/series/harbor/watch-states',
      body: { states: MIDWAY_BEFORE },
    });
  });

  it('resets the show at once, asking no dialog, and offers the first regular episode', async () => {
    serveWithSaves({
      series: makeSeries(),
      seasons: [makeSeason(0, 2), makeSeason(1, 3, 2)],
      next: makeEpisode(1, 3),
    });
    renderDetail();
    await findTitle('Harbor & Vine');

    choose(RESET);

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Play S01E01' })).toBeDefined();
    expect(savedWrites()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        body: { ids: ['s1e1', 's1e2'], as: 'reset' },
      },
    ]);
  });

  it('puts the show back when the mark is refused, and says nothing', async () => {
    serveWithSaves(midway(), true);
    renderDetail();
    await findTitle('Harbor & Vine');

    choose(MARK);
    expect(screen.getByText('All 22 episodes watched')).toBeDefined();

    expect(await screen.findByText('13 of 22 episodes watched')).toBeDefined();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it.each([
    [MARK, finished, 'Every episode is already watched.'],
    [RESET, unstarted, 'Nothing to reset.'],
  ])(
    '%s with nothing to do says so, and sends nothing',
    async (label, detail, message) => {
      serveWithSaves(detail());
      renderDetail();
      await findTitle('Harbor & Vine');

      choose(label);

      expect(screen.getByText(message)).toBeDefined();
      expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
      expect(writes()).toEqual([]);
    }
  );

  it.each([MARK, RESET])(
    '%s says nothing and sends nothing on a show with no episodes',
    async (label) => {
      serveWithSaves({ series: makeSeries(), seasons: [], next: null });
      renderDetail();
      await findTitle('Harbor & Vine');

      choose(label);

      expect(screen.queryByRole('status')).toBeNull();
      expect(writes()).toEqual([]);
    }
  );

  it('takes the Undo off with the page', async () => {
    serveWithSaves(midway(), false, MIDWAY_BEFORE);
    renderDetail();
    await findTitle('Harbor & Vine');
    choose(MARK);
    expect(await screen.findByText('Marked 9 episodes watched.')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /season 2/i }));

    expect(screen.getByRole('heading', { name: 'Season' })).toBeDefined();
    expect(screen.queryByText('Marked 9 episodes watched.')).toBeNull();
  });
});

/**
 * 22 — Series (TV), Phase 2 (issue #192): the series heart beside the button —
 * the movie page's circle, named by the prototype's own tips. It fills before
 * the save is confirmed and is put back if the save is refused, through the
 * shared `saveSeriesFavorite`: `POST /api/series/:id/favorite { value }`.
 */
describe('SeriesDetail: a press away from the open Watched menu', () => {
  it('only shuts it, and plays nothing', async () => {
    serve(midway());
    renderDetail();
    await findTitle('Harbor & Vine');
    fireEvent.click(screen.getByRole('button', { name: 'Watched' }));

    const play = screen.getByRole('button', { name: 'Resume S02E04' });
    fireEvent.pointerDown(play);
    fireEvent.click(play);

    expect(screen.queryByRole('menu')).toBeNull();
    expect(pathname()).toBe('/series/harbor');
  });
});

describe('SeriesDetail — the heart', () => {
  const ADD_FAVORITE = /add to favorites/i;
  const REMOVE_FAVORITE = /in favorites, click to remove/i;

  it('offers to add a series nobody has favorited', async () => {
    serveWithSaves(unstarted({ isFavorite: false }));

    renderDetail();
    await findTitle('Harbor & Vine');

    const heart = screen.getByRole('button', { name: ADD_FAVORITE });
    expect(heart.getAttribute('aria-pressed')).toBe('false');
  });

  it('arrives filled for a series already in Favorites', async () => {
    serveWithSaves(unstarted({ isFavorite: true }));

    renderDetail();
    await findTitle('Harbor & Vine');

    const heart = screen.getByRole('button', { name: REMOVE_FAVORITE });
    expect(heart.getAttribute('aria-pressed')).toBe('true');
  });

  it('fills the heart the moment it is pressed', async () => {
    serveWithSaves(unstarted({ isFavorite: false }));

    renderDetail();
    await findTitle('Harbor & Vine');
    fireEvent.click(screen.getByRole('button', { name: ADD_FAVORITE }));

    const heart = screen.getByRole('button', { name: REMOVE_FAVORITE });
    expect(heart.getAttribute('aria-pressed')).toBe('true');
  });

  it('saves the favorite to the series’ own route', async () => {
    serveWithSaves(unstarted({ isFavorite: false }));

    renderDetail('harbor');
    await findTitle('Harbor & Vine');
    fireEvent.click(screen.getByRole('button', { name: ADD_FAVORITE }));

    await waitFor(() => expect(savedWrites()).toHaveLength(1));
    expect(savedWrites()[0]).toEqual({
      url: '/api/series/harbor/favorite',
      body: { value: true },
    });
  });

  it('takes a series back out of Favorites', async () => {
    serveWithSaves(unstarted({ isFavorite: true }));

    renderDetail();
    await findTitle('Harbor & Vine');
    fireEvent.click(screen.getByRole('button', { name: REMOVE_FAVORITE }));

    await waitFor(() =>
      expect(savedWrites()[0]?.body).toEqual({ value: false })
    );
    expect(screen.getByRole('button', { name: ADD_FAVORITE })).toBeDefined();
  });

  it('puts the heart back when the save is refused, and keeps the page', async () => {
    serveWithSaves(unstarted({ isFavorite: false }), true);

    renderDetail();
    await findTitle('Harbor & Vine');
    fireEvent.click(screen.getByRole('button', { name: ADD_FAVORITE }));

    await waitFor(() => expect(savedWrites()).toHaveLength(1));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: ADD_FAVORITE })).toBeDefined()
    );
    expect(
      screen
        .getByRole('button', { name: ADD_FAVORITE })
        .getAttribute('aria-pressed')
    ).toBe('false');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Harbor & Vine' })
    ).toBeDefined();
  });
});

/**
 * 34 — Backdrop veil (issue #289): the series page draws the same **Detail
 * backdrop** as the movie page — its backdrop under the **Backdrop veil** and
 * the theme's `accentSoft` — and exactly one, the glossary's invariant. The
 * art's geometry is the molecule's suite's to prove, not this one's.
 */
describe('SeriesDetail — the Detail backdrop', () => {
  // The backdrop is drawn once decoded, which the stub lets each test do.
  // `warmArt` keeps what it warmed, or is warming, for the life of the page,
  // so each test names a backdrop of its own.
  const images = stubImage();

  it('draws its backdrop under the Backdrop veil’s accent wash', async () => {
    serve(unstarted({ backdropPath: 'veil/backdrop.jpg' }));

    const { container } = renderDetail();
    await findTitle('Harbor & Vine');
    await images.decode('/api/images/veil/backdrop.jpg');

    const art = Array.from(container.querySelectorAll('*')).find((el) =>
      window
        .getComputedStyle(el)
        .backgroundImage.includes('/api/images/veil/backdrop.jpg')
    );
    const layer = art?.closest('[aria-hidden="true"]');
    expect(layer).toBeTruthy();

    const painted = (layer ? paintedBackgrounds(layer) : [])
      .join('\n')
      .replace(/\s+/g, '');
    expect(painted).toContain(theme.colors.accentSoft.replace(/\s+/g, ''));
  });

  it('draws exactly one Detail backdrop', async () => {
    serve(unstarted({ backdropPath: 'onlyone/backdrop.jpg' }));

    const { container } = renderDetail();
    await findTitle('Harbor & Vine');
    await images.decode('/api/images/onlyone/backdrop.jpg');

    const arts = Array.from(container.querySelectorAll('*')).filter((el) =>
      window
        .getComputedStyle(el)
        .backgroundImage.includes('/api/images/onlyone/backdrop.jpg')
    );
    expect(arts).toHaveLength(1);
    expect(arts[0]?.closest('[aria-hidden="true"]')).toBeTruthy();
  });
});

/**
 * 38 — Title editing, Slice 1: "delete a series" (issue #304).
 *
 * The **Series edit menu** in the hero's corner, where the movie page's ⋯ sits:
 * its Danger row opens the Delete dialog naming this show and every episode it
 * holds, across all its seasons.
 */
describe('SeriesDetail — the ⋯ menu', () => {
  it('draws the ⋯ menu once the series has loaded', async () => {
    serve(unstarted());

    renderDetail();
    await findTitle('Harbor & Vine');

    expect(screen.getByRole('button', { name: 'More options' })).toBeTruthy();
  });

  it('draws no ⋯ menu while the series loads, or for one that is gone', async () => {
    fetchMock.mockResolvedValue(notFoundResponse());

    renderDetail('gone');
    await screen.findByRole('link', { name: /back to library/i });

    expect(screen.queryByRole('button', { name: 'More options' })).toBeNull();
  });

  it('opens the Delete dialog for this show, its What goes drawn', async () => {
    // Log 51 Q6: the body is What goes / What stays, no episode count.
    serve(unstarted());
    renderDetail();
    await findTitle('Harbor & Vine');

    fireEvent.click(screen.getByRole('button', { name: 'More options' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete series' }));

    const open = screen.getByRole('dialog', {
      name: 'Delete “Harbor & Vine”?',
    });
    expect(within(open).getByText('What goes')).toBeTruthy();
    expect(writes()).toEqual([]);
  });
});

/**
 * 26 — TMDB ratings (issue #372), end to end: the series page reads the
 * household's _Fill in ratings from TMDB_ and draws the **Shown rating** in
 * its read-only stars — TMDB's, tagged, for an unrated series while on; the
 * family's own Rating, unmarked, whatever TMDB says. The page gains no
 * picker: a series' Rating is still set in the series edit.
 */
describe('SeriesDetail — the Shown rating', () => {
  function tree(tmdbRatings: boolean | null) {
    const preference = makeDisplayPreferenceApi({ tmdbRatings });
    return (
      <DisplayPreferenceContext.Provider value={preference}>
        <MemoryRouter initialEntries={['/series/harbor']}>
          <ThemeProvider theme={theme}>
            <SnackbarProvider>
              <Routes>
                <Route path="/series/:id" element={<SeriesDetail />} />
              </Routes>
            </SnackbarProvider>
          </ThemeProvider>
        </MemoryRouter>
      </DisplayPreferenceContext.Provider>
    );
  }

  function renderWithPreference(tmdbRatings: boolean | null) {
    return render(tree(tmdbRatings));
  }

  it('draws TMDB’s rating, tagged, on an unrated series while on — and no picker', async () => {
    serve(unstarted({ rating: null, tmdbScore: 7.4 }));

    renderWithPreference(true);
    await findTitle('Harbor & Vine');

    expect(screen.getByText('7.4')).toBeDefined();
    expect(screen.getByText('TMDB')).toBeDefined();
    expect(screen.queryByRole('group', { name: 'Your rating' })).toBeNull();
    expect(screen.queryByRole('button', { name: /clear rating/i })).toBeNull();
  });

  it('follows a flip under a loaded series, without reading it again', async () => {
    serve(unstarted({ rating: null, tmdbScore: 7.4 }));

    const { rerender } = renderWithPreference(true);
    await findTitle('Harbor & Vine');
    expect(screen.getByText('TMDB')).toBeDefined();
    const reads = fetchMock.mock.calls.length;

    rerender(tree(false));

    expect(screen.queryByText('TMDB')).toBeNull();
    expect(screen.queryByText('7.4')).toBeNull();

    rerender(tree(true));

    expect(screen.getByText('7.4')).toBeDefined();
    expect(screen.getByText('TMDB')).toBeDefined();
    expect(fetchMock.mock.calls.length).toBe(reads);
  });

  it('draws a rated series’ own Rating, unmarked, where an unrated one draws TMDB’s', async () => {
    serve(unstarted({ rating: null, tmdbScore: 7.4 }));
    const unrated = renderWithPreference(true);
    await findTitle('Harbor & Vine');
    expect(screen.getByText('TMDB')).toBeDefined();
    unrated.unmount();

    serve(unstarted({ rating: 8, tmdbScore: 3.1 }));
    renderWithPreference(true);
    await findTitle('Harbor & Vine');

    expect(screen.getByText('8.0')).toBeDefined();
    expect(screen.queryByText('3.0')).toBeNull();
    expect(screen.queryByText('TMDB')).toBeNull();
  });
});

/**
 * 47 — Manage library, issue #413, on the page: the series' Delete dialog
 * reads the show's **Linked files** off the record the page already holds
 * (since log 51 Q6 answered by the detail read, now as `deleteFacts`), and a
 * failed delete leaves the page on the show, the dialog's confirm live again.
 */
describe('SeriesDetail — deleting a linked show', () => {
  const KEPT = 'Its folder, in your library folder';

  /** Two seasons of 10 and 12, the last episode of season 2 linked. */
  function oneLinkedEpisode(): SeriesDetailPayload {
    const detail = unstarted();
    const last = detail.seasons[1]!.episodes[11]!;
    detail.seasons[1]!.episodes[11] = {
      ...last,
      videoFolderId: 'lf1',
      videoPath: 'Harbor & Vine/S02E12.mkv',
    };
    return {
      ...detail,
      deleteFacts: {
        path: 'D:/Shows/Harbor & Vine',
        linkedFiles: 'folder',
        originalPath: null,
      },
    };
  }

  function openDeleteDialog() {
    fireEvent.click(screen.getByRole('button', { name: 'More options' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete series' }));
    return screen.getByRole('dialog', { name: 'Delete “Harbor & Vine”?' });
  }

  it('lists a linked show’s files from the read’s deleteFacts', async () => {
    serve(oneLinkedEpisode());
    renderDetail();
    await findTitle('Harbor & Vine');

    expect(within(openDeleteDialog()).getByText(KEPT)).toBeDefined();
  });

  it('stays on the show when the delete fails', async () => {
    const detail = oneLinkedEpisode();
    fetchMock.mockImplementation((input, init) => {
      if ((init?.method ?? 'GET').toUpperCase() === 'DELETE') {
        return Promise.resolve(serverErrorResponse());
      }
      if (String(input).includes('/api/series/')) {
        return Promise.resolve(okResponse(detail));
      }
      return Promise.reject(new Error(`Unexpected request: ${String(input)}`));
    });
    renderDetail();
    await findTitle('Harbor & Vine');
    const dialog = openDeleteDialog();

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Delete series' })
    );

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([, init]) => (init?.method ?? 'GET').toUpperCase() === 'DELETE'
        )
      ).toBe(true)
    );
    await waitFor(() =>
      expect(
        (
          within(dialog).getByRole('button', {
            name: 'Delete series',
          }) as HTMLButtonElement
        ).disabled
      ).toBe(false)
    );
    expect(pathname()).toBe('/series/harbor');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Harbor & Vine' })
    ).toBeTruthy();
  });
});

/**
 * Library audit (issue #464): a poster frame whose poster names a file that no
 * longer exists used to draw a bare gradient. A poster that fails to load now
 * falls back to the same captioned **Default poster** a poster-less show's
 * frame draws: its tag, its title and the **Wordmark**.
 */
describe('SeriesDetail: a poster that fails to load', () => {
  const MISSING_POSTER = '/api/images/harbor/poster.jpg';

  /** Fails the frame's poster the way the browser does when the file is gone. */
  function failPoster() {
    const img = document.querySelector(`img[src="${MISSING_POSTER}"]`);
    if (img === null) {
      throw new Error('the poster frame loads no <img> of its poster to fail');
    }
    fireEvent.error(img);
  }

  it('captions the frame and draws the Wordmark once its poster fails', async () => {
    serve(unstarted({ posterPath: 'harbor/poster.jpg', backdropPath: null }));

    renderDetail();
    await findTitle('Harbor & Vine');
    failPoster();

    expect(screen.getByText('Drama · 2019–2023')).toBeDefined();
    // Once as the page heading, once as the poster's caption.
    expect(screen.getAllByText('Harbor & Vine')).toHaveLength(2);
    expect(screen.getAllByText('Flix')).toHaveLength(1);
  });

  it('paints the gradient, not the missing file, in the frame', async () => {
    serve(unstarted({ posterPath: 'harbor/poster.jpg', backdropPath: null }));

    renderDetail();
    await findTitle('Harbor & Vine');
    failPoster();

    expect(document.querySelector(`img[src="${MISSING_POSTER}"]`)).toBeNull();
    const backgrounds = Array.from(document.querySelectorAll('*')).map(
      (element) => window.getComputedStyle(element).backgroundImage
    );
    expect(backgrounds.some((bg) => bg.includes(MISSING_POSTER))).toBe(false);
  });
});

/**
 * 77, Instant posters, Phase 2 (issue #731): the detail poster frame is its
 * page's first paint, so it is never a **Lazy poster**.
 */
describe('SeriesDetail: the poster frame is never lazy', () => {
  it('asks for its poster at once, with no loading or decoding attribute', async () => {
    serve(unstarted({ posterPath: 'harbor/poster.jpg', backdropPath: null }));

    renderDetail();
    await findTitle('Harbor & Vine');

    const img = document.querySelector(
      'img[src="/api/images/harbor/poster.jpg"]'
    );
    if (img === null) throw new Error('the poster frame draws no <img>');
    expect(img.hasAttribute('loading')).toBe(false);
    expect(img.hasAttribute('decoding')).toBe(false);
  });
});
