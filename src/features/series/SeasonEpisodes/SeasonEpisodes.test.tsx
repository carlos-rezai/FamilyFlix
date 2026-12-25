import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import {
  MemoryRouter,
  Route,
  Routes,
  type MemoryRouterProps,
} from 'react-router-dom';

import { SeasonEpisodes } from './SeasonEpisodes';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import type {
  Episode,
  EpisodeWatchState,
  SeasonSummary,
  Series,
  SeriesDetail,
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
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { stubImage } from '@/test-support/stubImage/stubImage';

/**
 * 22 — Series (TV), Phase 3 (issue #193): the season page's organism.
 *
 * It reads the same series read as the series page — `GET /api/series/:id` —
 * and draws `page.SeasonPage` for the season in the URL: _Back to series_, the
 * show's title over _Season 2_, the _Resume E04_ / _Play E01_ button (inert
 * until episode playback exists), the `8 episodes · 3 watched` count line,
 * the **Watched menu**, one **Episode row** per episode, and the _Other
 * seasons_ cards.
 *
 * Its writes flip on screen at once and flip back on refusal: the **Watched
 * button** through the shared `saveEpisodeWatched`
 * (`POST /api/episodes/:id/watched`), the menus through
 * `POST /api/series/:id/watch-marks`. Both follow the movie's rule on screen
 * too: watched forgets the resume position.
 *
 * The cards are a **Sideways move**, a `replace`, so _Back to series_ is one
 * step to the series page however many seasons were looked at, and the page's
 * **Landing** is the series page. An unknown season is the not-found face.
 */

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

beforeEach(() => {
  fetchMock =
    vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function makeSeries(overrides: Partial<Series> = {}): Series {
  return {
    id: 'harbor',
    tmdbId: null,
    title: 'Harbor & Vine',
    year: 2019,
    endYear: 2023,
    synopsis: null,
    creator: 'Mara Quinn',
    cast: [],
    rating: 8,
    isFavorite: false,
    posterPath: null,
    backdropPath: null,
    originalTitle: null,
    tmdbScore: null,
    genres: [{ id: 'g1', name: 'Drama' }],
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
  status: WatchStatus = 'unwatched',
  overrides: Partial<Episode> = {}
): Episode {
  return {
    id: `s${season}e${number}`,
    seriesId: 'harbor',
    season,
    number,
    title: null,
    airDate: null,
    runtimeMinutes: 44,
    videoQuality: null,
    watched: status === 'watched',
    resumePositionSeconds: status === 'in-progress' ? 660 : 0,
    status,
    videoPath: `harbor-2019/season-0${season}/e${number}.mp4`,
    videoFolderId: null,
    stillPath: null,
    sourceFile: null,
    subtitles: [],
    lastWatchedAt: null,
    ...overrides,
  };
}

/** A season of `count`, every episode in `status`; next is its first. */
function uniform(
  number: number,
  count: number,
  status: WatchStatus = 'unwatched'
): SeasonSummary {
  const episodes = Array.from({ length: count }, (_, index) =>
    makeEpisode(number, index + 1, status)
  );
  return { number, episodes, next: episodes[0] ?? null, posterPath: null };
}

/** Season 2 of eight: E01–E03 watched, E04 part-way (11:00 of 44:00), the rest unstarted. */
function midSeason(): SeasonSummary {
  const episodes = [1, 2, 3, 4, 5, 6, 7, 8].map((number) => {
    if (number <= 3) {
      return makeEpisode(2, number, 'watched', {
        title: number === 1 ? 'The Return' : null,
        airDate: number === 1 ? '2020-03-04' : null,
      });
    }
    if (number === 4) {
      return makeEpisode(2, number, 'in-progress', { title: 'The Harvest' });
    }
    return makeEpisode(2, number);
  });
  return { number: 2, episodes, next: episodes[3], posterPath: null };
}

/** Three seasons, the family in the middle of the second. */
function harbor(seasons: SeasonSummary[] = defaultSeasons()): SeriesDetail {
  return { series: makeSeries(), seasons, next: null };
}

function defaultSeasons(): SeasonSummary[] {
  return [uniform(1, 2, 'watched'), midSeason(), uniform(3, 1)];
}

/**
 * Answer the read with `detail`; echo every write, or refuse it. A **Watch
 * mark** is answered with `before`, what it changed.
 */
function serve(
  detail: SeriesDetail,
  {
    refuse = false,
    before = [],
  }: { refuse?: boolean; before?: EpisodeWatchState[] } = {}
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
    if (url === `/api/series/${detail.series.id}`) {
      return Promise.resolve(okResponse(detail));
    }
    if (url.startsWith('/api/series/')) {
      return Promise.resolve(notFoundResponse('Unknown series'));
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

function renderSeason(
  initialEntries: MemoryRouterProps['initialEntries'] = [
    '/series/harbor/season/2',
  ]
) {
  return render(
    <MemoryRouter
      initialEntries={initialEntries}
      initialIndex={(initialEntries?.length ?? 1) - 1}
    >
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <Routes>
            <Route path="/" element={<h1>Your library</h1>} />
            <Route path="/series/:id" element={<h1>Series page</h1>} />
            <Route path="/series/:id/season/:n" element={<SeasonEpisodes />} />
            <Route path="/episode/:id/play" element={<h1>Player</h1>} />
          </Routes>
        </SnackbarProvider>
      </ThemeProvider>
      <LocationProbe />
    </MemoryRouter>
  );
}

const findSeasonHeading = (label = 'Season 2') =>
  screen.findByRole('heading', { level: 1, name: label });

/** One episode row, by its `S02E04` code. */
function episodeRow(code: string): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^${code}\\b`) });
}

/** The **Watched button** inside one row. */
function watchedButtonOf(code: string): HTMLElement {
  return within(episodeRow(code)).getByRole('button', {
    name: `Watched · ${code}`,
  });
}

/** A season's **Season card** under _Other seasons_, by its `S03` numeral. */
const seasonCard = (number: number) =>
  screen.getByRole('button', {
    name: new RegExp(`^S0${number}.*\\bSeason ${number}\\b`),
  });

/** Every row's Watched button state, in order. */
function pressedStates(): (string | null)[] {
  return screen
    .getAllByRole('button', { name: /^Watched · S\d\dE\d\d$/ })
    .map((control) => control.getAttribute('aria-pressed'));
}

/** Every write the page issued, as url and parsed body. */
function writes() {
  return fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET').toUpperCase() !== 'GET')
    .map(([input, init]) => ({
      url: String(input),
      method: (init?.method ?? 'GET').toUpperCase(),
      body: JSON.parse(String(init?.body)) as unknown,
    }));
}

describe('SeasonEpisodes — the header', () => {
  it('loads the series named by the URL and reads its title over Season N', async () => {
    serve(harbor());

    renderSeason();

    expect(await findSeasonHeading('Season 2')).toBeDefined();
    expect(screen.getByText('Harbor & Vine')).toBeDefined();
    expect(fetchMock.mock.calls.map(([input]) => String(input))).toContain(
      '/api/series/harbor'
    );
  });

  it('offers Resume E04 when the season’s next episode is part watched', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();

    expect(screen.getByRole('button', { name: 'Resume E04' })).toBeDefined();
  });

  it('offers Play E01 for a season nobody has started', async () => {
    serve(harbor([uniform(1, 3)]));

    renderSeason(['/series/harbor/season/1']);
    await findSeasonHeading('Season 1');

    expect(screen.getByRole('button', { name: 'Play E01' })).toBeDefined();
  });

  // 22 — Series (TV), Phase 4 (issue #194): the button is no longer inert.
  it('opens the player on the season’s part-watched episode, as a push', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();
    fireEvent.click(screen.getByRole('button', { name: 'Resume E04' }));

    expect(pathname()).toBe('/episode/s2e4/play');
    expect(navigationType()).toBe('PUSH');
    expect(writes()).toEqual([]);
  });

  it('opens the player on E01 of a season nobody has started', async () => {
    serve(harbor([uniform(1, 3)]));

    renderSeason(['/series/harbor/season/1']);
    await findSeasonHeading('Season 1');
    fireEvent.click(screen.getByRole('button', { name: 'Play E01' }));

    expect(pathname()).toBe('/episode/s1e1/play');
  });

  it('reads the count line as 8 episodes · 3 watched', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();

    expect(screen.getByText('8 episodes')).toBeDefined();
    expect(screen.getByText('3 watched')).toBeDefined();
  });
});

describe('SeasonEpisodes — the episode rows', () => {
  it('draws one row per episode of the season, in order', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();

    const codes = screen
      .getAllByRole('button', { name: /^S\d\dE\d\d\b/ })
      .map((row) => row.getAttribute('aria-label')?.slice(0, 6));
    expect(codes).toEqual([
      'S02E01',
      'S02E02',
      'S02E03',
      'S02E04',
      'S02E05',
      'S02E06',
      'S02E07',
      'S02E08',
    ]);
  });

  it('reads each row’s title, or Untitled episode, and the air date when there is one', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();

    expect(within(episodeRow('S02E01')).getByText('The Return')).toBeDefined();
    expect(within(episodeRow('S02E01')).getByText('Mar 4, 2020')).toBeDefined();
    expect(
      within(episodeRow('S02E02')).getByText('Untitled episode')
    ).toBeDefined();
  });

  it('draws the Resume label and bar on the part-watched row alone', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();

    expect(
      within(episodeRow('S02E04')).getByText('Resume · 11:00 of 44:00')
    ).toBeDefined();
    expect(within(episodeRow('S02E04')).getByRole('progressbar')).toBeDefined();
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  });

  it('fills the disc of every watched episode', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();

    expect(pressedStates()).toEqual([
      'true',
      'true',
      'true',
      'false',
      'false',
      'false',
      'false',
      'false',
    ]);
  });

  // 22 — Series (TV), Phase 4 (issue #194): a row now plays its episode.
  it('opens the player on the row’s own episode when the row is clicked', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();
    fireEvent.click(episodeRow('S02E05'));

    expect(pathname()).toBe('/episode/s2e5/play');
    expect(navigationType()).toBe('PUSH');
    expect(writes()).toEqual([]);
  });

  it.each(['Enter', ' '])(
    'opens the player on the row’s episode from the keyboard (%j)',
    async (key) => {
      serve(harbor());

      renderSeason();
      await findSeasonHeading();
      fireEvent.keyDown(episodeRow('S02E06'), { key });

      expect(pathname()).toBe('/episode/s2e6/play');
    }
  );
});

describe('SeasonEpisodes: the Watched button', () => {
  it('marks the episode the moment the button is pressed, and counts it', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();
    fireEvent.click(watchedButtonOf('S02E05'));

    expect(watchedButtonOf('S02E05').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('4 watched')).toBeDefined();
  });

  it('saves the mark through the episode’s watched route', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();
    fireEvent.click(watchedButtonOf('S02E05'));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toEqual({
      url: '/api/episodes/s2e5/watched',
      method: 'POST',
      body: { value: true },
    });
  });

  it('forgets a part-watched episode’s resume position when it is marked watched', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();
    fireEvent.click(watchedButtonOf('S02E04'));

    expect(watchedButtonOf('S02E04').getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText(/^Resume · /)).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('unmarks a watched episode', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();
    fireEvent.click(watchedButtonOf('S02E02'));

    expect(watchedButtonOf('S02E02').getAttribute('aria-pressed')).toBe(
      'false'
    );
    expect(screen.getByText('2 watched')).toBeDefined();
    await waitFor(() =>
      expect(writes()[0]).toEqual({
        url: '/api/episodes/s2e2/watched',
        method: 'POST',
        body: { value: false },
      })
    );
  });

  it('never opens the row when the button is pressed', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();
    fireEvent.click(watchedButtonOf('S02E05'));

    expect(pathname()).toBe('/series/harbor/season/2');
  });

  it('puts the mark, the count and the Resume label back when the save is refused', async () => {
    serve(harbor(), { refuse: true });

    renderSeason();
    await findSeasonHeading();
    fireEvent.click(watchedButtonOf('S02E04'));

    await waitFor(() => expect(writes()).toHaveLength(1));
    await waitFor(() =>
      expect(watchedButtonOf('S02E04').getAttribute('aria-pressed')).toBe(
        'false'
      )
    );
    expect(watchedButtonOf('S02E04').getAttribute('title')).toBe(
      'In progress, click to mark watched'
    );
    expect(screen.getByText('3 watched')).toBeDefined();
    expect(
      within(episodeRow('S02E04')).getByText('Resume · 11:00 of 44:00')
    ).toBeDefined();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Season 2' })
    ).toBeDefined();
  });
});

/**
 * 88, Watched edit, Phase 2 (issue #823): the button reads the episode's
 * `status`, so a row's ring and its _Resume_ line always agree.
 */
describe('SeasonEpisodes: an episode in progress', () => {
  const stoppedAt = (overrides: Partial<Episode>): SeriesDetail => {
    const episode = makeEpisode(1, 1, 'in-progress', overrides);
    return harbor([
      { number: 1, episodes: [episode], next: episode, posterPath: null },
    ]);
  };

  it('is still in progress when it was stopped at its very end', async () => {
    serve(stoppedAt({ resumePositionSeconds: 44 * 60 }));

    renderSeason(['/series/harbor/season/1']);
    await findSeasonHeading('Season 1');

    expect(watchedButtonOf('S01E01').getAttribute('title')).toBe(
      'In progress, click to mark watched'
    );
    expect(screen.getByText('Resume · 44:00 of 44:00')).toBeDefined();
  });

  it('draws an empty ring beside its Resume line when its length is unknown', async () => {
    serve(stoppedAt({ runtimeMinutes: null }));

    renderSeason(['/series/harbor/season/1']);
    await findSeasonHeading('Season 1');

    const control = watchedButtonOf('S01E01');
    expect(control.getAttribute('title')).toBe(
      'In progress, click to mark watched'
    );
    expect(resolvedStyle(control).background).toContain(
      `${theme.colors.accent} 0%`
    );
    expect(screen.getByText('Resume · 11:00')).toBeDefined();
  });
});

/**
 * 88, Watched edit, Phase 4 (issue #828): the **Watched menu** on the count
 * line, in place of the button whose label flipped. Which episodes each item
 * changes, and what it says, is `useWatchedEdit`'s suite's to prove.
 */
describe('SeasonEpisodes: the Watched menu', () => {
  const pill = () => screen.getByRole('button', { name: 'Watched' });
  const item = (name: string) => screen.getByRole('menuitem', { name });

  /** Opens the pill the way a keyboard user does: focused, then pressed. */
  function openWatchedMenu() {
    pill().focus();
    fireEvent.click(pill());
  }

  function choose(label: string) {
    openWatchedMenu();
    fireEvent.click(item(label));
  }

  it('hangs from a 38px pill that says it opens a menu', async () => {
    serve(harbor());
    renderSeason();
    await findSeasonHeading();

    expect(pill().getAttribute('aria-haspopup')).toBe('menu');
    expect(pill().getAttribute('aria-expanded')).toBe('false');
    expect(pill().getAttribute('aria-pressed')).toBeNull();
    expect(resolvedStyle(pill()).height).toBe('38px');

    openWatchedMenu();

    expect(pill().getAttribute('aria-expanded')).toBe('true');
    expect(resolvedStyle(screen.getByRole('menu')).right).toBe('0');
  });

  it.each<[string, WatchStatus]>([
    ['untouched', 'unwatched'],
    ['in progress', 'in-progress'],
    ['watched', 'watched'],
  ])('offers the same two items over a season %s', async (_label, status) => {
    serve(harbor([uniform(1, 3, status)]));
    renderSeason(['/series/harbor/season/1']);
    await findSeasonHeading('Season 1');

    openWatchedMenu();

    expect(
      screen.getAllByRole('menuitem').map((row) => row.textContent)
    ).toEqual(['Mark season as watched', 'Reset season']);
    expect(
      screen.queryByRole('button', { name: /^Mark season (un)?watched$/ })
    ).toBeNull();
  });

  it('draws Reset season alone as the Danger row', async () => {
    serve(harbor());
    renderSeason();
    await findSeasonHeading();

    openWatchedMenu();

    // The `danger` token, then the `text` token, as jsdom reports them.
    expect(getComputedStyle(item('Reset season')).color).toBe(
      'rgb(201, 122, 106)'
    );
    expect(getComputedStyle(item('Mark season as watched')).color).toBe(
      'rgb(243, 236, 224)'
    );
  });

  it('gives focus back to the pill on Escape, and after a choice', async () => {
    serve(harbor());
    renderSeason();
    await findSeasonHeading();

    openWatchedMenu();
    expect(document.activeElement).toBe(item('Mark season as watched'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(pill());

    choose('Mark season as watched');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(pill());
  });

  it('marks the season in the URL watched at once', async () => {
    serve(harbor());
    renderSeason();
    await findSeasonHeading();

    choose('Mark season as watched');

    expect(pressedStates()).toEqual(Array<string>(8).fill('true'));
    expect(screen.getByText('8 watched')).toBeDefined();
    expect(screen.queryByText(/^Resume · /)).toBeNull();
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        method: 'POST',
        body: { ids: ['s2e4', 's2e5', 's2e6', 's2e7', 's2e8'], as: 'watched' },
      },
    ]);
  });

  it('resets the season at once, asking no dialog, and brings it back on Undo', async () => {
    const watchedOnce = (id: string): EpisodeWatchState => ({
      id,
      watched: true,
      resumePositionSeconds: 0,
      lastWatchedAt: null,
    });
    const before: EpisodeWatchState[] = [
      watchedOnce('s2e1'),
      watchedOnce('s2e2'),
      watchedOnce('s2e3'),
      {
        id: 's2e4',
        watched: false,
        resumePositionSeconds: 660,
        lastWatchedAt: '2026-06-01T00:00:00.000Z',
      },
    ];
    serve(harbor(), { before });
    renderSeason();
    await findSeasonHeading();

    choose('Reset season');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('0 watched')).toBeDefined();
    expect(screen.queryByText(/^Resume · /)).toBeNull();
    expect(screen.getByRole('button', { name: 'Play E01' })).toBeDefined();
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        method: 'POST',
        body: { ids: ['s2e1', 's2e2', 's2e3', 's2e4'], as: 'reset' },
      },
    ]);

    const notice = within(await screen.findByRole('status'));
    expect(notice.getByText('Reset 4 episodes.')).toBeDefined();
    fireEvent.click(notice.getByRole('button', { name: 'Undo' }));

    expect(screen.getByText('3 watched')).toBeDefined();
    expect(screen.getByText('Resume · 11:00 of 44:00')).toBeDefined();
  });
});

/**
 * 88, Watched edit, Phase 5 (issue #830): each other season is the **Season
 * card** the **Series page** draws, in place of a name pill.
 */
describe('SeasonEpisodes: Other seasons', () => {
  it('draws a card for every other season, in order, and none for this one', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();

    expect(screen.getByText('Other seasons')).toBeDefined();
    expect(
      screen
        .getAllByText(/^Season \d+$/, { selector: 'button *' })
        .map((label) => label.textContent)
    ).toEqual(['Season 1', 'Season 3']);
    expect(seasonCard(1)).toBeDefined();
    expect(seasonCard(3)).toBeDefined();
  });

  it('draws each card’s poster and how much of its season is watched', async () => {
    const first = uniform(1, 2, 'watched');
    const third = uniform(3, 4);
    third.episodes[0] = makeEpisode(3, 1, 'watched');
    third.episodes[1] = makeEpisode(3, 2, 'in-progress');
    serve(
      harbor([
        { ...first, posterPath: 'harbor-2019/S01-poster.jpg' },
        midSeason(),
        third,
      ])
    );

    renderSeason();
    await findSeasonHeading();

    const done = seasonCard(1);
    expect(done.innerHTML).toContain('/api/images/harbor-2019/S01-poster.jpg');
    expect(within(done).getByText('2 episodes')).toBeDefined();
    expect(within(done).getByRole('img', { name: 'Watched' })).toBeDefined();

    // The part-watched second episode is not counted.
    const going = seasonCard(3);
    expect(within(going).getByText('1 of 4 watched')).toBeDefined();
    expect(
      within(going).getByRole('progressbar').getAttribute('aria-valuenow')
    ).toBe('25');
  });

  it('lays the cards out smaller than the Series page’s, as drawn', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();

    const grid = seasonCard(1).parentElement;
    if (grid === null) throw new Error('the card sits in no grid');
    const style = resolvedStyle(grid);
    expect(style.display).toBe('grid');
    expect(style['grid-template-columns']).toBe(
      'repeat(auto-fill,minmax(160px,200px))'
    );
  });

  it('counts a mark that reaches an earlier season at once, and its Undo', async () => {
    const before: EpisodeWatchState[] = ['s1e1', 's1e2', 's2e1'].map((id) => ({
      id,
      watched: false,
      resumePositionSeconds: 0,
      lastWatchedAt: null,
    }));
    serve(harbor([uniform(1, 2), uniform(2, 3)]), { before });
    renderSeason();
    await findSeasonHeading();
    expect(
      within(seasonCard(1)).queryByRole('img', { name: 'Watched' })
    ).toBeNull();

    fireEvent.click(
      within(episodeRow('S02E01')).getByRole('button', {
        name: 'More for S02E01',
      })
    );
    fireEvent.click(
      screen.getByRole('menuitem', {
        name: 'Mark everything up to here as watched',
      })
    );

    expect(
      within(seasonCard(1)).getByRole('img', { name: 'Watched' })
    ).toBeDefined();

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    expect(
      within(seasonCard(1)).queryByRole('img', { name: 'Watched' })
    ).toBeNull();
  });

  it('counts a mark made on the season just left', async () => {
    serve(harbor());
    renderSeason();
    await findSeasonHeading();

    fireEvent.click(watchedButtonOf('S02E05'));
    fireEvent.click(seasonCard(3));
    await findSeasonHeading('Season 3');

    expect(within(seasonCard(2)).getByText('4 of 8 watched')).toBeDefined();
  });

  it('draws no Other seasons for a series of one season', async () => {
    serve(harbor([midSeason()]));

    renderSeason();
    await findSeasonHeading();

    expect(screen.queryByText('Other seasons')).toBeNull();
  });

  it('opens the other season in place, as a replace', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading();
    fireEvent.click(seasonCard(3));

    expect(await findSeasonHeading('Season 3')).toBeDefined();
    expect(pathname()).toBe('/series/harbor/season/3');
    expect(navigationType()).toBe('REPLACE');
  });

  it('reaches the series page in one Back step however many seasons were looked at', async () => {
    serve(harbor());

    renderSeason(['/series/harbor', '/series/harbor/season/2']);
    await findSeasonHeading();
    fireEvent.click(seasonCard(3));
    await findSeasonHeading('Season 3');
    fireEvent.click(seasonCard(1));
    await findSeasonHeading('Season 1');

    fireEvent.click(screen.getByRole('button', { name: 'Back to series' }));

    await waitFor(() => expect(pathname()).toBe('/series/harbor'));
    expect(navigationType()).toBe('POP');
  });
});

describe('SeasonEpisodes — Back', () => {
  it('steps back to the series page it was opened from', async () => {
    serve(harbor());

    renderSeason(['/series/harbor', '/series/harbor/season/2']);
    await findSeasonHeading();
    fireEvent.click(screen.getByRole('button', { name: 'Back to series' }));

    await waitFor(() => expect(pathname()).toBe('/series/harbor'));
    expect(navigationType()).toBe('POP');
  });

  it('lands on the series page when the season was opened by deep link', async () => {
    serve(harbor());

    renderSeason(['/series/harbor/season/2']);
    await findSeasonHeading();
    fireEvent.click(screen.getByRole('button', { name: 'Back to series' }));

    await waitFor(() => expect(pathname()).toBe('/series/harbor'));
    expect(navigationType()).toBe('PUSH');
  });
});

describe('SeasonEpisodes — not found', () => {
  it('draws the not-found face for a season the series does not have', async () => {
    serve(harbor());

    renderSeason(['/series/harbor/season/9']);

    expect(await screen.findByText(/isn’t here/)).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Season 9' })).toBeNull();
    expect(screen.queryAllByRole('button', { name: /^S\d\dE\d\d\b/ })).toEqual(
      []
    );
  });

  it('draws the not-found face for a series the library does not hold', async () => {
    serve(harbor());

    renderSeason(['/series/gone/season/1']);

    expect(await screen.findByText(/isn’t here/)).toBeDefined();
  });
});

/**
 * 38 — Title editing, Slice 1: "delete a series" (issue #304). The ⋯ menu sits
 * on the title, not on one of its parts: the season page draws none.
 */
describe('SeasonEpisodes — no ⋯ menu', () => {
  it('draws no More options menu on the season page', async () => {
    serve(harbor());

    renderSeason();
    await findSeasonHeading('Season 2');

    expect(screen.queryByRole('button', { name: 'More options' })).toBeNull();
    expect(screen.queryByRole('menuitem')).toBeNull();
  });
});

/**
 * The season page draws the series' **Detail backdrop**, as the **Series
 * page** does: the show's backdrop in the art layer behind the column, once.
 * The veil and the art's geometry are the molecule's suite's to prove.
 */
describe('SeasonEpisodes — the Detail backdrop', () => {
  // The backdrop is drawn once decoded, which the stub lets the test do.
  // `warmArt` keeps what it warmed for the life of the page, so the test
  // names a backdrop of its own.
  const images = stubImage();

  /** Every element painting the series' backdrop image. */
  function backdropArt(container: HTMLElement): Element[] {
    return Array.from(container.querySelectorAll('*')).filter((el) =>
      window
        .getComputedStyle(el)
        .backgroundImage.includes('/api/images/behind/backdrop.jpg')
    );
  }

  it('draws the series’ backdrop behind the season, exactly once', async () => {
    serve({
      ...harbor(),
      series: makeSeries({ backdropPath: 'behind/backdrop.jpg' }),
    });

    const { container } = renderSeason();
    const heading = await findSeasonHeading('Season 2');
    await images.decode('/api/images/behind/backdrop.jpg');

    const arts = backdropArt(container);
    expect(arts).toHaveLength(1);
    const layer = arts[0]?.closest('[aria-hidden="true"]');
    expect(layer).toBeTruthy();
    const order = layer?.compareDocumentPosition(heading) ?? 0;
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

/**
 * 88, Watched edit, Phase 3 (issue #825): the **Episode menu** on a row,
 * wired to the page. What each mark does on screen is `useWatchedEdit`'s
 * suite's to prove, and the ⋯ itself `EpisodeRow`'s.
 */
describe('SeasonEpisodes: the Episode menu', () => {
  /** Opens one row's ⋯ and presses the item. */
  function choose(code: string, label: string) {
    fireEvent.click(
      within(episodeRow(code)).getByRole('button', { name: `More for ${code}` })
    );
    fireEvent.click(screen.getByRole('menuitem', { name: label }));
  }

  it('marks an episode watched from its menu, at once', async () => {
    serve(harbor());
    renderSeason();
    await findSeasonHeading();

    choose('S02E05', 'Mark as watched');

    expect(watchedButtonOf('S02E05').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('4 watched')).toBeDefined();
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        method: 'POST',
        body: { ids: ['s2e5'], as: 'watched' },
      },
    ]);
  });

  it('marks a watched episode unwatched from its menu', async () => {
    serve(harbor());
    renderSeason();
    await findSeasonHeading();

    choose('S02E01', 'Mark as unwatched');

    expect(watchedButtonOf('S02E01').getAttribute('aria-pressed')).toBe(
      'false'
    );
    expect(screen.getByText('2 watched')).toBeDefined();
  });

  it('starts an episode over: its Resume line goes, and nothing plays', async () => {
    serve(harbor());
    renderSeason();
    await findSeasonHeading();
    expect(screen.getByText('Resume · 11:00 of 44:00')).toBeDefined();

    choose('S02E04', 'Start over (clear progress)');

    expect(screen.queryByText('Resume · 11:00 of 44:00')).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByRole('button', { name: 'Play E04' })).toBeDefined();
    expect(pathname()).toBe('/series/harbor/season/2');
    expect(writes().map((write) => write.body)).toEqual([
      { ids: ['s2e4'], as: 'reset' },
    ]);
  });

  it('puts the row back when the mark is refused, and says nothing', async () => {
    serve(harbor(), { refuse: true });
    renderSeason();
    await findSeasonHeading();

    choose('S02E04', 'Start over (clear progress)');
    expect(screen.queryByText('Resume · 11:00 of 44:00')).toBeNull();

    expect(await screen.findByText('Resume · 11:00 of 44:00')).toBeDefined();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  // 88, Watched edit, Phase 4 (issue #827).
  it('marks everything up to an episode, and nothing plays', async () => {
    serve(harbor());
    renderSeason();
    await findSeasonHeading();

    choose('S02E06', 'Mark everything up to here as watched');

    expect(pressedStates()).toEqual([
      ...Array<string>(6).fill('true'),
      'false',
      'false',
    ]);
    expect(screen.getByText('6 watched')).toBeDefined();
    expect(pathname()).toBe('/series/harbor/season/2');
    expect(writes().map((write) => write.body)).toEqual([
      { ids: ['s2e4', 's2e5', 's2e6'], as: 'watched' },
    ]);
  });

  it('marks the specials up to a special, and nothing plays', async () => {
    serve(harbor([uniform(0, 3), ...defaultSeasons()]));
    renderSeason(['/series/harbor/season/0']);
    await findSeasonHeading('Season 0');

    choose('S00E02', 'Mark everything up to here as watched');

    expect(pressedStates()).toEqual(['true', 'true', 'false']);
    expect(pathname()).toBe('/series/harbor/season/0');
    expect(writes().map((write) => write.body)).toEqual([
      { ids: ['s0e1', 's0e2'], as: 'watched' },
    ]);
  });
});

/**
 * 88, Watched edit (issue #833): a press away from an open menu only shuts it,
 * as the prototype's click-away layer has it. The layer is `Menu`'s suite's.
 */
describe('SeasonEpisodes: a press away from an open menu', () => {
  /** A real press: a pointerdown, then the click it becomes. */
  function press(element: HTMLElement) {
    fireEvent.pointerDown(element);
    fireEvent.click(element);
  }

  it.each([
    ['an Episode menu', 'More for S02E04'],
    ['the Watched menu', 'Watched'],
  ])('only shuts %s, and plays nothing', async (_menu, trigger) => {
    serve(harbor());
    renderSeason();
    await findSeasonHeading();
    fireEvent.click(screen.getByRole('button', { name: trigger }));

    press(episodeRow('S02E05'));

    expect(screen.queryByRole('menu')).toBeNull();
    expect(pathname()).toBe('/series/harbor/season/2');
    expect(writes()).toEqual([]);

    // The next press opens the episode, as ever.
    press(episodeRow('S02E05'));

    expect(pathname()).toBe('/episode/s2e5/play');
  });
});

/**
 * 88, Watched edit, Phase 3 (issue #826): the **Undo notice** over the page.
 * When one rises, and what _Undo_ writes, is `useWatchedEdit`'s suite's.
 */
describe('SeasonEpisodes: the Undo notice', () => {
  const MARKED = 'Marked 1 episode watched.';
  const BEFORE: EpisodeWatchState[] = [
    {
      id: 's2e4',
      watched: false,
      resumePositionSeconds: 660,
      lastWatchedAt: '2026-06-01T00:00:00.000Z',
    },
  ];

  /** The season with S02E04's ring pressed and its notice up. */
  async function pressRing(
    initialEntries?: MemoryRouterProps['initialEntries']
  ) {
    serve(harbor(), { before: BEFORE });
    renderSeason(initialEntries);
    await findSeasonHeading();
    fireEvent.click(watchedButtonOf('S02E04'));
    return within(await screen.findByRole('status'));
  }

  it('brings a ring pressed by mistake back to its place on Undo', async () => {
    const notice = await pressRing();
    expect(notice.getByText(MARKED)).toBeDefined();
    expect(screen.queryByText('Resume · 11:00 of 44:00')).toBeNull();

    fireEvent.click(notice.getByRole('button', { name: 'Undo' }));

    expect(screen.getByText('Resume · 11:00 of 44:00')).toBeDefined();
    expect(screen.getByText('3 watched')).toBeDefined();
    await waitFor(() => expect(screen.queryByText(MARKED)).toBeNull());
    expect(writes()[1]).toEqual({
      url: '/api/series/harbor/watch-states',
      method: 'POST',
      body: { states: BEFORE },
    });
  });

  it('leaves the mark when the notice is closed with ✕', async () => {
    const notice = await pressRing();

    fireEvent.click(notice.getByRole('button', { name: 'Dismiss' }));

    await waitFor(() => expect(screen.queryByText(MARKED)).toBeNull());
    expect(watchedButtonOf('S02E04').getAttribute('aria-pressed')).toBe('true');
    expect(writes()).toHaveLength(1);
  });

  it('stays over a Sideways move, and still undoes the season left', async () => {
    await pressRing();

    fireEvent.click(seasonCard(3));
    await findSeasonHeading('Season 3');
    expect(screen.getByText(MARKED)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    fireEvent.click(seasonCard(2));
    await findSeasonHeading('Season 2');

    expect(screen.getByText('Resume · 11:00 of 44:00')).toBeDefined();
  });

  it('goes with the page', async () => {
    await pressRing(['/series/harbor', '/series/harbor/season/2']);

    fireEvent.click(screen.getByRole('button', { name: 'Back to series' }));

    expect(
      await screen.findByRole('heading', { name: 'Series page' })
    ).toBeDefined();
    await waitFor(() => expect(screen.queryByText(MARKED)).toBeNull());
  });
});
