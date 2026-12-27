import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  act,
  render,
  screen,
  waitFor,
  fireEvent,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import LibraryPage from './LibraryPage';
import { DisplayPreferenceProvider } from '@/App/DisplayPreferenceProvider/DisplayPreferenceProvider';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import type {
  HomePayload,
  HomeRow,
  LibraryTab,
  SeriesHomePayload,
} from '@/types';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';

const HOME_PAYLOAD: HomeRow[] = [
  {
    genre: 'Action',
    count: 214,
    movies: [makeMovie({ id: 'a1', title: 'Northwind' })],
  },
];

/**
 * One home response, in the named-section envelope `GET /api/home` answers
 * with (issue #18). This page reads only `rows`; the continue section arrives
 * in the same request but has no surface here yet.
 */
function homeResponse(rows: HomeRow[]): Response {
  const payload: HomePayload = {
    continuePlaylists: [],
    continueWatching: [],
    favorites: [],
    rows,
    other: null,
  };
  return okResponse(payload);
}

/**
 * The genre list `GET /api/genres` answers with — what the header's Genre pill
 * is built from. Always served, and never from the home queue below: it is a
 * second endpoint with its own lifetime, and no test here is about it.
 */
function genreListResponse(): Response {
  return okResponse({
    total: 1,
    genres: [{ id: 'g1', name: 'Action', count: 1 }],
  });
}

let fetchMock: ReturnType<
  typeof vi.fn<(input: RequestInfo | URL) => Promise<Response>>
>;

/**
 * The answers queued for `/api/home`, oldest first — one per load, so a retry
 * takes the next. Queued per endpoint rather than per call because the page
 * issues two requests and the order they go out in is not this page's promise.
 */
let homeQueue: Array<() => Promise<Response>>;

beforeEach(() => {
  homeQueue = [];
  fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>();
  // Anything requested other than those two rejects, so a page that fans out
  // per genre fails loudly.
  fetchMock.mockImplementation((input) => {
    const url = String(input);
    // The Start tab's read on the Launch entry, refused: the Movies tab draws.
    if (url === '/api/settings') {
      return Promise.resolve(serverErrorResponse());
    }
    if (url.includes('/api/genres')) {
      return Promise.resolve(genreListResponse());
    }
    if (url.includes('/api/home')) {
      const next = homeQueue.shift();
      return next
        ? next()
        : Promise.reject(new Error(`Unqueued home request: ${url}`));
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Queue one successful home response. */
function respondWithRows(rows: HomeRow[]) {
  homeQueue.push(() => Promise.resolve(homeResponse(rows)));
}

/** Queue one failed home response, for the load the retry button comes back from. */
function failNextHome() {
  homeQueue.push(() => Promise.reject(new Error('network down')));
}

function mountPage(url = '/') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <DisplayPreferenceProvider>
            <LibraryPage />
          </DisplayPreferenceProvider>
        </SnackbarProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

/**
 * Mounts the page and waits for the **Launch entry**'s settings read to settle
 * (refused here unless a test says otherwise), so the header is drawn.
 */
async function renderPage(url = '/') {
  const view = mountPage(url);
  await screen.findByRole('banner');
  return view;
}

/** The header's **Wordmark**: the banner's first element, never a control. */
const logo = () => {
  const wordmark = screen.getByRole('banner').firstElementChild;
  expect(wordmark?.textContent).toBe('FamilyFlix');
  expect(wordmark?.closest('button')).toBeNull();
  return wordmark;
};
const gear = () => screen.getByRole('button', { name: 'Settings' });
const searchBox = () =>
  screen.getByRole('textbox', {
    name: 'Search your movies',
  }) as HTMLInputElement;

/** The query string of the home request the page issued, whichever went first. */
function requestedQuery(): URLSearchParams {
  const url = fetchMock.mock.calls
    .map(([input]) => String(input))
    .find((candidate) => candidate.includes('/api/home'));
  return new URLSearchParams((url ?? '').split('?')[1] ?? '');
}

/**
 * The browse home is composition only: the chrome from `MainLayout` and the
 * body from the library feature's `MovieRows`. What those two do once mounted
 * — load states, rows, the favorite heart — is tested where it lives.
 */
describe('LibraryPage', () => {
  it('mounts the genre rows inside the layout chrome', async () => {
    respondWithRows(HOME_PAYLOAD);

    await renderPage();

    expect(logo()).toBeDefined();
    expect(gear()).toBeDefined();
    expect(await screen.findByRole('region', { name: 'Action' })).toBeDefined();
  });

  it('mounts the search bar in the header, beside the chrome that was always there', async () => {
    respondWithRows(HOME_PAYLOAD);

    await renderPage();

    expect(searchBox()).toBeDefined();
    expect(logo()).toBeDefined();
    expect(gear()).toBeDefined();
    await screen.findByRole('region', { name: 'Action' });
  });

  it('holds no query of its own — the URL feeds both the box and the request', async () => {
    // The page composes two subtrees that never speak to each other; a query
    // in the URL reaches both without the page storing anything.
    respondWithRows(HOME_PAYLOAD);

    await renderPage('/?q=northwind');

    expect(searchBox().value).toBe('northwind');
    await waitFor(() => expect(requestedQuery().get('q')).toBe('northwind'));
  });

  it('keeps the header rendered through loading, failure, and success', async () => {
    failNextHome();
    respondWithRows(HOME_PAYLOAD);

    await renderPage();

    // Loading.
    expect(logo()).toBeDefined();
    expect(gear()).toBeDefined();

    // Failed.
    await screen.findByText(/couldn.t load your library/i);
    expect(logo()).toBeDefined();
    expect(gear()).toBeDefined();

    // Loaded.
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    await screen.findByRole('heading', { name: 'Action' });
    await waitFor(() => {
      expect(logo()).toBeDefined();
    });
    expect(gear()).toBeDefined();
  });
});

/**
 * 05 — Search + filter, Phase 3: "the Sort dropdown" (issue #35). The header
 * grows its second control, in the slot on the other side of the spacer.
 */
describe('LibraryPage — the header controls', () => {
  const sortPill = (value = 'Recently Added') =>
    screen.getByRole('button', { name: `Sort: ${value}` });

  it('mounts the sort dropdown in the header, beside the search box and the gear', async () => {
    respondWithRows(HOME_PAYLOAD);

    await renderPage();

    expect(sortPill()).toBeDefined();
    expect(searchBox()).toBeDefined();
    expect(gear()).toBeDefined();
    await screen.findByRole('region', { name: 'Action' });
  });

  it('opens showing the order the URL carries, and asks the route for it too', async () => {
    // Same URL, both subtrees: the pill and the request agree without the page
    // holding anything.
    respondWithRows(HOME_PAYLOAD);

    await renderPage('/?sort=a-z');

    expect(sortPill('Title (A–Z)')).toBeDefined();
    await waitFor(() => expect(requestedQuery().get('sort')).toBe('a-z'));
  });

  it('keeps the sort dropdown rendered while the library is still loading', async () => {
    // Everything but the settings read, which is refused, stays in flight.
    fetchMock.mockImplementation((input) =>
      String(input) === '/api/settings'
        ? Promise.resolve(serverErrorResponse())
        : new Promise<Response>(() => undefined)
    );

    await renderPage();

    expect(sortPill()).toBeDefined();
    expect(searchBox()).toBeDefined();
  });
});

/**
 * 05 — Search + filter, Phase 4: "the Genre dropdown" (issue #36). The header
 * now loads something of its own, from a second endpoint with a different
 * lifetime to the home payload's — so the page issues two requests, and neither
 * may spoil the other.
 */
describe('LibraryPage — the genre dropdown in the header', () => {
  const genrePill = (value = 'All Genres') =>
    screen.getByRole('button', { name: `Genre: ${value}` });

  const sortPill = () =>
    screen.getByRole('button', { name: 'Sort: Recently Added' });

  /** The genre list `GET /api/genres` answers with, as its own 200. */
  function genreListResponse(): Response {
    return okResponse({
      total: 12,
      genres: [{ id: 'g1', name: 'Action', count: 3 }],
    });
  }

  /** The home payload and the genre list, each answered on its own endpoint. */
  function serveBoth(rows: HomeRow[] = HOME_PAYLOAD) {
    fetchMock.mockImplementation((input) => {
      const url = String(input);
      if (url === '/api/settings') {
        return Promise.resolve(serverErrorResponse());
      }
      if (url.includes('/api/genres')) {
        return Promise.resolve(genreListResponse());
      }
      if (url.includes('/api/home')) {
        return Promise.resolve(homeResponse(rows));
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    });
  }

  it('mounts all three controls in the header, beside the gear', async () => {
    serveBoth();

    await renderPage();

    expect(genrePill()).toBeDefined();
    expect(sortPill()).toBeDefined();
    expect(searchBox()).toBeDefined();
    expect(gear()).toBeDefined();
    await screen.findByRole('region', { name: 'Action' });
  });

  it('opens on the household’s view under an old ?genre=, not the genre', async () => {
    // Since issue #759 the pill reads only the Row view; a held ?genre= from
    // a build that filtered the home is read past.
    serveBoth();

    await renderPage('/?genre=Action');

    expect(genrePill('All Genres')).toBeDefined();
  });

  it('loads the rows even when the genre list fails', async () => {
    // The genre list has no error state by design; its failure must not become
    // the library's.
    fetchMock.mockImplementation((input) => {
      const url = String(input);
      if (url === '/api/settings') {
        return Promise.resolve(serverErrorResponse());
      }
      if (url.includes('/api/genres')) {
        return Promise.reject(new Error('offline'));
      }
      return Promise.resolve(homeResponse(HOME_PAYLOAD));
    });

    await renderPage();

    expect(await screen.findByRole('region', { name: 'Action' })).toBeDefined();
    expect(genrePill()).toBeDefined();
  });
});

/**
 * 05 — Search + filter, Phase 5: "the Rating dropdown" (issue #37). The last
 * of the four header controls, and the one with no visible caption — so the
 * page's claim is that all four are mounted and all four feed the one request.
 */
describe('LibraryPage — the rating dropdown in the header', () => {
  // The Rating pill waits for the Half-star bands read (issue #780), so the
  // settings read lands here, the household's defaults.
  beforeEach(() => {
    const base = fetchMock.getMockImplementation();
    fetchMock.mockImplementation((input) =>
      String(input) === '/api/settings'
        ? Promise.resolve(okResponse(makeSettings()))
        : base
          ? base(input)
          : Promise.reject(new Error(`Unexpected request: ${String(input)}`))
    );
  });

  const genrePill = (value = 'All Genres') =>
    screen.getByRole('button', { name: `Genre: ${value}` });

  const ratingPill = (value = 'All ratings') =>
    screen.getByRole('button', { name: `Rating: ${value}` });

  const sortPill = (value = 'Recently Added') =>
    screen.getByRole('button', { name: `Sort: ${value}` });

  it('mounts all four controls in the header, beside the gear', async () => {
    respondWithRows(HOME_PAYLOAD);

    await renderPage();

    expect(searchBox()).toBeDefined();
    expect(genrePill()).toBeDefined();
    expect(ratingPill()).toBeDefined();
    expect(sortPill()).toBeDefined();
    expect(gear()).toBeDefined();
    await screen.findByRole('region', { name: 'Action' });
  });

  it('opens showing the band the URL carries, and asks the route for it too', async () => {
    // Same URL, both subtrees: the pill and the request agree without the page
    // holding anything.
    respondWithRows(HOME_PAYLOAD);

    await renderPage('/?rating=6-8');

    expect(ratingPill('3+')).toBeDefined();
    await waitFor(() => expect(requestedQuery().get('rating')).toBe('6-8'));
  });

  it('asks one narrowed question of the route, not three', async () => {
    // "Highest rated films with a lighthouse in them" is a single request.
    respondWithRows(HOME_PAYLOAD);

    await renderPage('/?q=lighthouse&sort=a-z&rating=8-10');

    await screen.findByRole('region', { name: 'Action' });
    const asked = requestedQuery();
    expect(asked.get('q')).toBe('lighthouse');
    expect(asked.get('sort')).toBe('a-z');
    expect(asked.get('rating')).toBe('8-10');
  });

  it('narrows the library when a band is chosen from the header', async () => {
    respondWithRows(HOME_PAYLOAD);
    respondWithRows([
      { genre: 'Action', count: 214, movies: [makeMovie({ id: 'a1' })] },
    ]);

    await renderPage();
    await screen.findByRole('region', { name: 'Action' });

    fireEvent.click(ratingPill());
    fireEvent.click(screen.getByRole('menuitem', { name: '4+' }));

    await waitFor(() =>
      expect(
        fetchMock.mock.calls
          .map(([input]) => String(input))
          .filter((url) => url.includes('/api/home'))
      ).toHaveLength(2)
    );
    expect(ratingPill('4+')).toBeDefined();
  });

  it('keeps the rating dropdown rendered while the library is still loading', async () => {
    // Everything but the settings read, which lands, stays in flight.
    fetchMock.mockImplementation((input) =>
      String(input) === '/api/settings'
        ? Promise.resolve(okResponse(makeSettings()))
        : new Promise<Response>(() => undefined)
    );

    await renderPage();

    expect(
      await screen.findByRole('button', { name: 'Rating: All ratings' })
    ).toBeDefined();
  });
});

// --- 11 — Movie form, Phase 1: "the gear is the only door" (issue #98) --------

/**
 * The rule the **Maintainer** term is built on: every maintainer surface is
 * reached through the gear, and nothing the **Family** sees on the **Browse
 * home** leads to one. The Movie form is the first of those surfaces to become
 * real, so this is the first slice where the rule can be broken by accident —
 * a stray "Add a movie" on an empty shelf, a link on a card's menu — and this
 * is where that would be caught.
 */
describe('LibraryPage — the gear is the only maintainer door', () => {
  it('offers exactly one control that leads to Settings', async () => {
    respondWithRows(HOME_PAYLOAD);

    await renderPage();
    await screen.findByRole('region', { name: 'Action' });

    expect(screen.getAllByRole('button', { name: 'Settings' })).toHaveLength(1);
  });

  it('offers no route to the movie form at all', async () => {
    respondWithRows(HOME_PAYLOAD);

    await renderPage();
    await screen.findByRole('region', { name: 'Action' });

    expect(screen.queryByRole('button', { name: /add a movie/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /add a movie/i })).toBeNull();
  });

  it('links to neither /edit nor /settings from anywhere in the body', async () => {
    respondWithRows(HOME_PAYLOAD);

    await renderPage();
    await screen.findByRole('region', { name: 'Action' });

    // The gear navigates rather than linking, so any anchor pointing at a
    // maintainer URL is a second door by definition.
    const destinations = screen
      .queryAllByRole('link')
      .map((link) => link.getAttribute('href') ?? '');
    for (const href of destinations) {
      expect(href.startsWith('/edit')).toBe(false);
      expect(href.startsWith('/settings')).toBe(false);
    }
  });

  // 14 — Export (issue #137): the backup is the maintainer's, behind the gear.
  it('offers no backup control', async () => {
    respondWithRows(HOME_PAYLOAD);

    await renderPage();
    await screen.findByRole('region', { name: 'Action' });

    expect(screen.queryByRole('button', { name: /back ?up/i })).toBeNull();
    expect(screen.queryByText(/back ?up/i)).toBeNull();
  });
});

/**
 * 22 — Series (TV), Phase 1 (issue #190): the Movies / Series switch and the
 * _All series_ grid. The page stays composition only: the switch is first in
 * the header's start slot, and which body stands under it is chosen off `tab`
 * inside the library feature.
 */
describe('LibraryPage — the Series tab', () => {
  const SERIES_PAYLOAD: SeriesHomePayload = {
    series: [
      {
        id: 's1',
        tmdbId: null,
        title: 'Harbor & Vine',
        year: 2021,
        endYear: null,
        synopsis: null,
        creator: 'Mara Quinn',
        cast: [],
        rating: 8,
        isFavorite: false,
        posterPath: null,
        backdropPath: null,
        originalTitle: null,
        tmdbScore: null,
        genres: [],
        watched: false,
        videoQuality: null,
        createdAt: '2026-09-23T00:00:00.000Z',
        updatedAt: '2026-09-23T00:00:00.000Z',
      },
    ],
    episodeCount: 2,
    continuePlaylists: [],
    continueWatching: [],
  };

  beforeEach(() => {
    // The Series tab reads its own endpoint; the Movies tab keeps its queue.
    fetchMock.mockImplementation((input) => {
      const url = String(input);
      if (url === '/api/settings') {
        return Promise.resolve(serverErrorResponse());
      }
      if (url.includes('/api/genres') || url.includes('/api/series/genres')) {
        return Promise.resolve(genreListResponse());
      }
      if (url.includes('/api/series')) {
        return Promise.resolve(okResponse(SERIES_PAYLOAD));
      }
      if (url.includes('/api/home')) {
        const next = homeQueue.shift();
        return next
          ? next()
          : Promise.reject(new Error(`Unqueued home request: ${url}`));
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    });
  });

  const tabs = () => screen.getByRole('group', { name: 'Library' });
  const seriesBox = () =>
    screen.getByRole('textbox', {
      name: 'Search your series',
    }) as HTMLInputElement;

  it('mounts the switch first in the header, ahead of the search box', async () => {
    respondWithRows(HOME_PAYLOAD);

    await renderPage();

    expect(comesBefore(tabs(), searchBox())).toBe(true);
    expect(
      within(tabs())
        .getByRole('button', { name: 'Movies' })
        .getAttribute('aria-pressed')
    ).toBe('true');
    await screen.findByRole('region', { name: 'Action' });
  });

  it('draws All series under the Series tab, and no genre rows', async () => {
    await renderPage('/?tab=series');

    expect(
      await screen.findByRole('heading', { name: 'All series' })
    ).toBeDefined();
    expect(
      await screen.findByRole('button', { name: 'Harbor & Vine' })
    ).toBeDefined();
    expect(screen.getByText('1 series · 2 episodes')).toBeDefined();
    expect(screen.queryByRole('region', { name: 'Action' })).toBeNull();
  });

  it('switches to Series, clearing the search box and renaming it', async () => {
    respondWithRows(HOME_PAYLOAD);

    await renderPage('/?q=northwind');
    expect(searchBox().value).toBe('northwind');

    act(() => {
      within(tabs()).getByRole('button', { name: 'Series' }).click();
    });

    expect(
      await screen.findByRole('heading', { name: 'All series' })
    ).toBeDefined();
    expect(seriesBox().value).toBe('');
  });
});

/**
 * 49, Start on Series, Phase 7 (issue #432): the launch, gated. The page
 * composes `StartTabGate` around its `MainLayout`, so on the **Launch entry**
 * (bare `/`, the router's first entry) nothing is drawn, the header included,
 * until the settings read settles: the **Start tab** Series opens on the
 * Series tab with no Movies frame before it; Movies, or a refused read, opens
 * on the Movies tab as always.
 */
describe('LibraryPage: the launch on the Start tab', () => {
  const tabs = () => screen.getByRole('group', { name: 'Library' });
  const pill = (label: 'Movies' | 'Series') =>
    within(tabs()).getByRole('button', { name: label });

  /** What `GET /api/settings` answers this test: a Start tab, or a refusal. */
  type SettingsAnswer = LibraryTab | 'refused';

  const ONE_SERIES: SeriesHomePayload = {
    series: [
      {
        id: 's1',
        tmdbId: null,
        title: 'Harbor & Vine',
        year: 2021,
        endYear: null,
        synopsis: null,
        creator: 'Mara Quinn',
        cast: [],
        rating: 8,
        isFavorite: false,
        posterPath: null,
        backdropPath: null,
        originalTitle: null,
        tmdbScore: null,
        genres: [],
        watched: false,
        videoQuality: null,
        createdAt: '2026-09-23T00:00:00.000Z',
        updatedAt: '2026-09-23T00:00:00.000Z',
      },
    ],
    episodeCount: 2,
    continuePlaylists: [],
    continueWatching: [],
  };

  /**
   * Serves the settings read, held until the returned `land` is called, and
   * the two tabs' own endpoints; the Movies tab keeps its queue.
   */
  function serveLaunch(
    answer: SettingsAnswer,
    seriesPayload: SeriesHomePayload = ONE_SERIES
  ): { land: () => Promise<void> } {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    fetchMock.mockImplementation((input) => {
      const url = String(input);
      if (url === '/api/settings') {
        return held.then(() =>
          answer === 'refused'
            ? serverErrorResponse()
            : okResponse(makeSettings({ startTab: answer }))
        );
      }
      if (url.includes('/api/genres') || url.includes('/api/series/genres')) {
        return Promise.resolve(genreListResponse());
      }
      if (url.includes('/api/series')) {
        return Promise.resolve(okResponse(seriesPayload));
      }
      if (url.includes('/api/home')) {
        const next = homeQueue.shift();
        return next
          ? next()
          : Promise.reject(new Error(`Unqueued home request: ${url}`));
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    });
    return {
      land: () =>
        act(async () => {
          release();
        }),
    };
  }

  function homeRequests(): number {
    return fetchMock.mock.calls
      .map(([input]) => String(input))
      .filter((asked) => asked.includes('/api/home')).length;
  }

  /**
   * Watches the document for the Movies pill pressed or a Movies genre row,
   * from before the first render to the end of the test: "at any point" is
   * every frame, not only the ones the test happens to look at.
   */
  function watchForMovies(): { seen: () => boolean; stop: () => void } {
    let seen = false;
    const look = () => {
      const pressedMovies = Array.from(
        document.querySelectorAll('button[aria-pressed="true"]')
      ).some((button) => button.textContent?.trim() === 'Movies');
      const actionRow = screen.queryByRole('region', { name: 'Action' });
      if (pressedMovies || actionRow !== null) {
        seen = true;
      }
    };
    const observer = new MutationObserver(look);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
    });
    return {
      seen: () => {
        look();
        return seen;
      },
      stop: () => observer.disconnect(),
    };
  }

  it('draws nothing, header included, while the settings read is pending', () => {
    serveLaunch('series');

    mountPage();

    expect(screen.queryByRole('banner')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Library' })).toBeNull();
  });

  it('with Series stored, draws the Series tab first and never a Movies row or a pressed Movies pill', async () => {
    const { land } = serveLaunch('series');
    const movies = watchForMovies();

    mountPage();
    await land();

    expect(
      await screen.findByRole('heading', { name: 'All series' })
    ).toBeDefined();
    expect(
      await screen.findByRole('button', { name: 'Harbor & Vine' })
    ).toBeDefined();
    expect(pill('Series').getAttribute('aria-pressed')).toBe('true');
    expect(pill('Movies').getAttribute('aria-pressed')).toBe('false');
    expect(homeRequests()).toBe(0);
    expect(movies.seen()).toBe(false);
    movies.stop();
  });

  it('with Movies stored, draws the Movies tab', async () => {
    respondWithRows(HOME_PAYLOAD);
    const { land } = serveLaunch('movies');

    mountPage();
    await land();

    expect(await screen.findByRole('region', { name: 'Action' })).toBeDefined();
    expect(pill('Movies').getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('heading', { name: 'All series' })).toBeNull();
  });

  it('with the read refused, draws the Movies tab', async () => {
    respondWithRows(HOME_PAYLOAD);
    const { land } = serveLaunch('refused');

    mountPage();
    await land();

    expect(await screen.findByRole('region', { name: 'Action' })).toBeDefined();
    expect(pill('Movies').getAttribute('aria-pressed')).toBe('true');
  });

  it('with Movies stored, a library that fails to load shows its usual RetryableFailure', async () => {
    failNextHome();
    const { land } = serveLaunch('movies');

    mountPage();
    await land();

    expect(await screen.findByText('Couldn’t load your library')).toBeDefined();
    expect(screen.getByRole('button', { name: /retry/i })).toBeDefined();
  });

  it('with Series stored and no series, draws the Series tab’s own empty face', async () => {
    const { land } = serveLaunch('series', {
      series: [],
      episodeCount: 0,
      continuePlaylists: [],
      continueWatching: [],
    });

    mountPage();
    await land();

    expect(
      await screen.findByRole('heading', { name: 'All series' })
    ).toBeDefined();
    expect(await screen.findByText('0 series · 0 episodes')).toBeDefined();
    expect(pill('Series').getAttribute('aria-pressed')).toBe('true');
    expect(homeRequests()).toBe(0);
  });
});

/**
 * 73, Header fit, Phase 2 (issue #695): the **Row view switch** is retired
 * for the Genre dropdown's **View rows**. The header draws no _View_ pill,
 * and the body still follows the tab's **Row view**, now chosen from the
 * Genre pill. Mounted under the app's `DisplayPreferenceProvider`, as `App`
 * does, the household storing Movies By genre and Series All.
 */
describe('LibraryPage: the Row view in the Genre pill', () => {
  const NO_SERIES: SeriesHomePayload = {
    series: [],
    episodeCount: 0,
    continuePlaylists: [],
    continueWatching: [],
  };

  beforeEach(() => {
    fetchMock.mockImplementation((input) => {
      const url = String(input);
      if (url === '/api/settings') {
        return Promise.resolve(
          okResponse(
            makeSettings({ movieRowView: 'genre', seriesRowView: 'all' })
          )
        );
      }
      if (url === '/api/settings/movie-row-view') {
        return Promise.resolve(okResponse({ value: 'all' }));
      }
      if (url === '/api/settings/series-row-view') {
        return Promise.resolve(okResponse({ value: 'genre' }));
      }
      if (url.includes('/api/genres') || url.includes('/api/series/genres')) {
        return Promise.resolve(genreListResponse());
      }
      if (url.includes('/api/series/rows')) {
        return Promise.resolve(
          okResponse({
            rows: [{ genre: 'Drama', count: 0, series: [] }],
            other: null,
            favorites: [],
            continueWatching: [],
          })
        );
      }
      if (url.includes('/api/series')) {
        return Promise.resolve(okResponse(NO_SERIES));
      }
      if (url.includes('/api/movies')) {
        return Promise.resolve(
          okResponse({
            movies: [makeMovie({ id: 'a1', title: 'Northwind' })],
            continueWatching: [],
          })
        );
      }
      if (url.includes('/api/home')) {
        return Promise.resolve(homeResponse(HOME_PAYLOAD));
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    });
  });

  async function renderWithPreferences(url = '/') {
    const view = render(
      <MemoryRouter initialEntries={[url]}>
        <ThemeProvider theme={theme}>
          <SnackbarProvider>
            <DisplayPreferenceProvider>
              <LibraryPage />
            </DisplayPreferenceProvider>
          </SnackbarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );
    await screen.findByRole('banner');
    return view;
  }

  const genrePill = (value: string) =>
    screen.findByRole('button', { name: `Genre: ${value}` });

  it('draws no View pill on either tab', async () => {
    await renderWithPreferences();
    await genrePill('All Genres');

    expect(screen.queryByRole('button', { name: /^View:/ })).toBeNull();

    act(() => {
      within(screen.getByRole('group', { name: 'Library' }))
        .getByRole('button', { name: 'Series' })
        .click();
    });
    await genrePill('All series');

    expect(screen.queryByRole('button', { name: /^View:/ })).toBeNull();
  });

  it('draws the Movies grid once “All movies” is chosen from the Genre pill', async () => {
    await renderWithPreferences();
    const control = await genrePill('All Genres');
    expect(
      screen.queryByRole('heading', { name: 'All movies', level: 2 })
    ).toBeNull();

    act(() => control.focus());
    fireEvent.click(control);
    fireEvent.click(screen.getByRole('menuitem', { name: 'All movies' }));

    expect(
      await screen.findByRole('heading', { name: 'All movies', level: 2 })
    ).toBeDefined();
    expect(await genrePill('All movies')).toBeDefined();
  });

  it('opens Series on its grid, the pill reading “All series”', async () => {
    await renderWithPreferences('/?tab=series');

    expect(await genrePill('All series')).toBeDefined();
    expect(
      await screen.findByRole('heading', { name: 'All series', level: 2 })
    ).toBeDefined();
  });

  it('leaves the Series grid once “All Genres” is chosen', async () => {
    await renderWithPreferences('/?tab=series');
    const control = await genrePill('All series');
    await screen.findByRole('heading', { name: 'All series', level: 2 });

    act(() => control.focus());
    fireEvent.click(control);
    fireEvent.click(screen.getByRole('menuitem', { name: 'All Genres' }));

    expect(await genrePill('All Genres')).toBeDefined();
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: 'All series', level: 2 })
      ).toBeNull()
    );
  });
});
