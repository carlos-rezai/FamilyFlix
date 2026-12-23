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
import { MemoryRouter, useNavigate } from 'react-router-dom';

import { MovieRows } from './MovieRows';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import {
  MOVIE_SORTS,
  type HomePayload,
  type HomeRow,
  type Movie,
} from '@/types';
import { toGenreQueryParams } from '@/utils';
import {
  LocationProbe,
  pathname,
  search,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { drawnStars } from '@/test-support/drawnStars/drawnStars';

/**
 * A library as `GET /api/home` returns it: alphabetical by genre, each row
 * capped at 15 movies while `count` stays the genre's true total (Action holds
 * 214 movies but ships 2 cards here).
 */
const LIBRARY: HomeRow[] = [
  {
    genre: 'Action',
    count: 214,
    movies: [
      makeMovie({ id: 'a1', title: 'Northwind' }),
      makeMovie({ id: 'a2', title: 'Ironclad' }),
    ],
  },
  {
    genre: 'Comedy',
    count: 3,
    movies: [makeMovie({ id: 'c1', title: 'Comet Season' })],
  },
  {
    genre: 'Drama',
    count: 7,
    movies: [makeMovie({ id: 'd1', title: 'Quiet Harbor' })],
  },
];

/**
 * Two movies part-way through, both of which `LIBRARY` also carries in a genre
 * row — a started movie earns a resume tile up top *and* keeps its poster card
 * below. One has a known runtime, the other doesn't.
 */
const IN_PROGRESS: Movie[] = [
  makeMovie({
    id: 'a1',
    title: 'Northwind',
    runtimeMinutes: 100,
    resumePositionSeconds: 1500,
    status: 'in-progress',
  }),
  makeMovie({
    id: 'd1',
    title: 'Quiet Harbor',
    runtimeMinutes: null,
    resumePositionSeconds: 2520,
    status: 'in-progress',
  }),
];

/**
 * One in-progress movie carrying no genre tags. It appears in no genre row, so
 * the payload's `rows` come back empty while the library plainly is not.
 */
const UNTAGGED: Movie[] = [
  makeMovie({
    id: 'u1',
    title: 'Lantern Road',
    runtimeMinutes: 100,
    resumePositionSeconds: 1500,
    status: 'in-progress',
    genres: [],
  }),
];

/**
 * Two favorites the payload's shelf carries. `Northwind` is also in the Action
 * row — a favorite earns a place on the shelf and keeps its poster card below.
 * `Lantern Road` is untagged, so the shelf is the only row that holds it.
 */
const FAVORITES: Movie[] = [
  makeMovie({ id: 'a1', title: 'Northwind', isFavorite: true }),
  makeMovie({ id: 'f2', title: 'Lantern Road', isFavorite: true, genres: [] }),
];

/**
 * One watched, untagged favorite. It earns no genre row and no resume tile, so
 * every section but the shelf comes back empty while the library plainly is
 * not — the case the empty-library guard's third term exists for.
 */
const WATCHED_UNTAGGED_FAVORITE: Movie[] = [
  makeMovie({
    id: 'w1',
    title: 'Harbour Lights',
    watched: true,
    status: 'watched',
    isFavorite: true,
    genres: [],
  }),
];

/** One movie per row, so "the heart in the Action row" is never ambiguous. */
const HOME_PAYLOAD: HomeRow[] = [
  {
    genre: 'Action',
    count: 3,
    movies: [makeMovie({ id: 'a1', title: 'Northwind', isFavorite: false })],
  },
  {
    genre: 'Comedy',
    count: 2,
    movies: [makeMovie({ id: 'c1', title: 'Comet Season', isFavorite: true })],
  },
];

/**
 * The named-section envelope `GET /api/home` answers with — both sections of
 * the browse home in the one response the screen makes.
 */
function homePayload(
  rows: HomeRow[],
  continueWatching: Movie[] = [],
  favorites: Movie[] = []
): HomePayload {
  return { continueWatching, favorites, rows, other: null };
}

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

/**
 * Serve the home aggregate from `rows`, and every favorite save from
 * `onFavorite`. Any other request is a fan-out this screen shouldn't make.
 */
function serve(
  rows: HomeRow[],
  onFavorite: () => Promise<Response> = () =>
    Promise.resolve(okResponse({ value: true }))
) {
  fetchMock.mockImplementation((input) => {
    const url = String(input);
    if (url.includes('/api/home')) {
      return Promise.resolve(okResponse(homePayload(rows)));
    }
    if (url.includes('/favorite')) {
      return onFavorite();
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

/**
 * Queue one successful home response. Anything requested other than the home
 * aggregate rejects, so a screen that fans out per genre fails loudly.
 */
function respondWithRows(
  rows: HomeRow[],
  continueWatching: Movie[] = [],
  favorites: Movie[] = []
) {
  fetchMock.mockImplementationOnce((input) => {
    const url = String(input);
    if (!url.includes('/api/home')) {
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    }
    return Promise.resolve(
      okResponse(homePayload(rows, continueWatching, favorites))
    );
  });
}

function renderRows(url = '/') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <MovieRows />
        </SnackbarProvider>
      </ThemeProvider>
      <LocationProbe />
    </MemoryRouter>
  );
}

/** The rows are done loading once the first genre heading is on screen. */
function findGenreHeading(name: string) {
  return screen.findByRole('heading', { name });
}

/** The favorite heart on the single card in one genre's row. */
function heartIn(genre: string) {
  return within(screen.getByRole('region', { name: genre })).getByRole(
    'button',
    { name: /favorite/i }
  );
}

/** Whether that row's heart reads as filled — the card's public "is a favorite". */
function isFilled(genre: string) {
  return heartIn(genre).getAttribute('aria-pressed');
}

/** The id of every movie the screen has attempted to save, in order. */
function favoriteSaves(): string[] {
  return fetchMock.mock.calls
    .map(([input]) => /\/api\/movies\/(.+)\/favorite/.exec(String(input)))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => decodeURIComponent(match[1]));
}

describe('MovieRows — loading the library', () => {
  it('renders one genre row per populated genre, in the order the home payload gives them', async () => {
    respondWithRows(LIBRARY);

    renderRows();

    await findGenreHeading('Action');

    const genres = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent);

    expect(genres).toEqual(['Action', 'Comedy', 'Drama']);
  });

  it('renders each genre row as a labelled region holding that genre’s movies as cards', async () => {
    respondWithRows(LIBRARY);

    renderRows();

    await findGenreHeading('Action');

    const action = within(screen.getByRole('region', { name: 'Action' }));
    expect(action.getAllByText('Northwind').length).toBeGreaterThan(0);
    expect(action.getAllByText('Ironclad').length).toBeGreaterThan(0);

    const comedy = within(screen.getByRole('region', { name: 'Comedy' }));
    expect(comedy.getAllByText('Comet Season').length).toBeGreaterThan(0);
    expect(comedy.queryByText('Northwind')).toBeNull();
  });

  it('shows skeleton genre rows, and no real rows, while the library is loading', () => {
    fetchMock.mockReturnValueOnce(new Promise<Response>(() => undefined));

    renderRows();

    expect(screen.getByRole('status', { name: /loading/i })).toBeDefined();
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
    expect(screen.queryByText(/your library is empty/i)).toBeNull();
    expect(screen.queryByText(/couldn.t load your library/i)).toBeNull();
  });

  it('shows the dedicated empty-library message, worded distinctly from a search miss, when no genre has movies', async () => {
    respondWithRows([]);

    renderRows();

    expect(await screen.findByText(/your library is empty/i)).toBeDefined();
    expect(screen.queryByText(/nothing here/i)).toBeNull();
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
  });

  it('shows a retryable error when the library fails to load', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));

    renderRows();

    expect(
      await screen.findByText(/couldn.t load your library/i)
    ).toBeDefined();
    expect(screen.getByRole('button', { name: /retry/i })).toBeDefined();
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
  });

  it('treats a non-OK response as a failed load', async () => {
    fetchMock.mockResolvedValueOnce(serverErrorResponse());

    renderRows();

    expect(
      await screen.findByText(/couldn.t load your library/i)
    ).toBeDefined();
    expect(screen.getByRole('button', { name: /retry/i })).toBeDefined();
  });

  it('recovers and renders the genre rows when retry succeeds', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));
    respondWithRows(LIBRARY);

    renderRows();

    fireEvent.click(await screen.findByRole('button', { name: /retry/i }));

    await findGenreHeading('Action');

    expect(screen.queryByText(/couldn.t load your library/i)).toBeNull();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    ).toEqual(['Action', 'Comedy', 'Drama']);
  });
});

/**
 * The section above the genre rows. What the mapper produces for one tile is
 * `continueView`'s business and is tested there; what only the assembled
 * screen can claim is where the section sits, where a tile leads, and when the
 * section is absent altogether.
 */
describe('MovieRows — the Continue Watching row', () => {
  it('renders the Continue Watching row above every genre row', async () => {
    respondWithRows(LIBRARY, IN_PROGRESS);

    renderRows();

    await findGenreHeading('Action');

    expect(
      screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    ).toEqual(['Continue Watching', 'Action', 'Comedy', 'Drama']);
  });

  it('renders the section from the same single home request', async () => {
    respondWithRows(LIBRARY, IN_PROGRESS);

    renderRows();

    await findGenreHeading('Action');

    const started = within(
      screen.getByRole('region', { name: 'Continue Watching' })
    );
    expect(started.getByText('Northwind')).toBeDefined();
    expect(started.getByText('Quiet Harbor')).toBeDefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('opens the movie detail page when a continue tile is clicked, not the player', async () => {
    respondWithRows(LIBRARY, IN_PROGRESS);

    renderRows();

    await findGenreHeading('Action');

    const started = within(
      screen.getByRole('region', { name: 'Continue Watching' })
    );
    fireEvent.click(started.getByText('Quiet Harbor'));

    expect(pathname()).toBe('/movie/d1');
  });

  it('leaves a started movie in its genre row as well', async () => {
    respondWithRows(LIBRARY, IN_PROGRESS);

    renderRows();

    await findGenreHeading('Action');

    // The same movie, two surfaces: a resume tile up top, a poster card below.
    const action = within(screen.getByRole('region', { name: 'Action' }));
    expect(action.getAllByText('Northwind').length).toBeGreaterThan(0);
  });

  it('is absent entirely — no heading, no empty shelf — when nothing is in progress', async () => {
    respondWithRows(LIBRARY);

    renderRows();

    await findGenreHeading('Action');

    expect(screen.queryByText(/continue watching/i)).toBeNull();
    expect(
      screen.queryByRole('region', { name: 'Continue Watching' })
    ).toBeNull();
  });
});

describe('MovieRows — the Favorites row', () => {
  it('renders the Favorites row between Continue Watching and the genre rows', async () => {
    respondWithRows(LIBRARY, IN_PROGRESS, FAVORITES);

    renderRows();

    await findGenreHeading('Action');

    expect(
      screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    ).toEqual(['Continue Watching', 'Favorites', 'Action', 'Comedy', 'Drama']);
  });

  it('renders the shelf from the same single home request', async () => {
    respondWithRows(LIBRARY, [], FAVORITES);

    renderRows();

    await findGenreHeading('Action');

    const shelf = within(screen.getByRole('region', { name: 'Favorites' }));
    expect(shelf.getAllByText('Northwind').length).toBeGreaterThan(0);
    expect(shelf.getAllByText('Lantern Road').length).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('opens the movie detail page when a card on the shelf is opened', async () => {
    respondWithRows(LIBRARY, [], FAVORITES);

    renderRows();

    await findGenreHeading('Action');

    const shelf = within(screen.getByRole('region', { name: 'Favorites' }));
    fireEvent.click(shelf.getByRole('button', { name: 'Lantern Road' }));

    expect(pathname()).toBe('/movie/f2');
  });

  it('leaves a favorite in its genre row as well', async () => {
    respondWithRows(LIBRARY, [], FAVORITES);

    renderRows();

    await findGenreHeading('Action');

    // The same movie, two surfaces: a card on the shelf and a card in Action.
    const shelf = within(screen.getByRole('region', { name: 'Favorites' }));
    expect(shelf.getAllByText('Northwind').length).toBeGreaterThan(0);

    const action = within(screen.getByRole('region', { name: 'Action' }));
    expect(action.getAllByText('Northwind').length).toBeGreaterThan(0);
  });

  it('is absent entirely — no heading, no empty shelf — when nothing is favorited', async () => {
    respondWithRows(LIBRARY);

    renderRows();

    await findGenreHeading('Action');

    expect(screen.queryByText(/favorites/i)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Favorites' })).toBeNull();
  });

  it('shows only the favorites a search left, since the shelf takes the same query', async () => {
    respondWithRows(HOME_PAYLOAD, [], [FAVORITES[0]]);

    renderRows('/?q=north');

    await findGenreHeading('Action');

    const shelf = within(screen.getByRole('region', { name: 'Favorites' }));
    expect(shelf.getAllByText('Northwind').length).toBeGreaterThan(0);
    expect(shelf.queryByText('Lantern Road')).toBeNull();
  });

  it('hides the shelf when a search excluded every favorite, leaving the rows it matched', async () => {
    respondWithRows(LIBRARY, [], []);

    renderRows('/?q=comet');

    await findGenreHeading('Action');

    expect(screen.queryByRole('region', { name: 'Favorites' })).toBeNull();
  });

  it('hides the shelf when a filter excluded every favorite, leaving the rows it matched', async () => {
    respondWithRows(LIBRARY, [], []);

    renderRows('/?rating=4-6');

    await findGenreHeading('Action');

    expect(screen.queryByRole('region', { name: 'Favorites' })).toBeNull();
  });

  it('shows no shelf while the library is loading — the same three skeleton rows and nothing else', () => {
    fetchMock.mockReturnValueOnce(new Promise<Response>(() => undefined));

    renderRows();

    expect(screen.getByRole('status', { name: /loading/i })).toBeDefined();
    expect(screen.queryByRole('region', { name: 'Favorites' })).toBeNull();
  });

  it('shows no shelf behind a failed load — one retryable error covers the whole screen', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));

    renderRows();

    expect(
      await screen.findByText(/couldn.t load your library/i)
    ).toBeDefined();
    expect(screen.queryByRole('region', { name: 'Favorites' })).toBeNull();
  });
});

describe('MovieRows — the empty library', () => {
  it('reports an empty library only when there are no genre rows and nothing in progress', async () => {
    respondWithRows([], []);

    renderRows();

    expect(await screen.findByText(/your library is empty/i)).toBeDefined();
    expect(screen.queryByText(/continue watching/i)).toBeNull();
  });

  it('shows the Continue Watching row, and no empty-library message, for an in-progress movie with no genre tags', async () => {
    // An untagged movie produces no genre row, so the rows are empty while the
    // library plainly is not.
    respondWithRows([], UNTAGGED);

    renderRows();

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Continue Watching',
      })
    ).toBeDefined();
    expect(screen.getByText('Lantern Road')).toBeDefined();
    expect(screen.queryByText(/your library is empty/i)).toBeNull();
  });

  it('shows the Favorites row, and no empty-library message, for a watched, untagged favorite', async () => {
    // Watched, so no resume tile; untagged, so no genre row. Without the
    // guard's third term the screen would print "Your library is empty"
    // directly above a populated shelf.
    respondWithRows([], [], WATCHED_UNTAGGED_FAVORITE);

    renderRows();

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Favorites' })
    ).toBeDefined();
    expect(screen.getAllByText('Harbour Lights').length).toBeGreaterThan(0);
    expect(screen.queryByText(/your library is empty/i)).toBeNull();
  });

  it('still says the library is empty when all three sections are empty', async () => {
    respondWithRows([], [], []);

    renderRows();

    expect(await screen.findByText(/your library is empty/i)).toBeDefined();
    expect(screen.queryByText(/nothing here/i)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Favorites' })).toBeNull();
    expect(screen.queryByText(/continue watching/i)).toBeNull();
  });
});

describe('MovieRows — a search that matched nothing', () => {
  it('says so plainly, and quotes back what was typed', async () => {
    // A miss must not read as a broken app, and the parent needs to see the
    // term to spot a typo in it.
    respondWithRows([], []);

    renderRows('/?q=lighthouse');

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(
      screen.getByText(
        'No movies match “lighthouse”. Try a different search or genre.'
      )
    ).toBeDefined();
  });

  it('keeps the empty library’s own words for a library that really is empty', async () => {
    // A bad search and an empty shelf are different situations, and the two
    // messages must be tellable apart.
    respondWithRows([], []);

    renderRows('/');

    expect(await screen.findByText(/your library is empty/i)).toBeDefined();
    expect(screen.queryByText('Nothing here')).toBeNull();
  });

  it('shows the rows, not the miss, when the search did match something', async () => {
    respondWithRows([LIBRARY[1]], []);

    renderRows('/?q=comet');

    expect(await findGenreHeading('Comedy')).toBeDefined();
    expect(screen.queryByText('Nothing here')).toBeNull();
    expect(screen.queryByText(/your library is empty/i)).toBeNull();
  });
});

describe('MovieRows — while a new query is loading', () => {
  /** A stand-in for the header's search bar: it only ever writes the URL. */
  function SearchTrigger() {
    const navigate = useNavigate();
    return (
      <button
        type="button"
        onClick={() => navigate('/?q=comet', { replace: true })}
      >
        Search
      </button>
    );
  }

  function renderSearchable() {
    return render(
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider theme={theme}>
          <SnackbarProvider>
            <MovieRows />
          </SnackbarProvider>
        </ThemeProvider>
        <SearchTrigger />
      </MemoryRouter>
    );
  }

  it('leaves the rows on screen instead of flashing the skeleton back', async () => {
    // The screen must not go grey on every letter — she is reading them.
    respondWithRows(LIBRARY, []);
    renderSearchable();
    await findGenreHeading('Action');

    // The next answer never arrives, so whatever is on screen is what stayed.
    fetchMock.mockImplementation(() => new Promise<Response>(() => undefined));
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('heading', { name: 'Action' })).toBeDefined();
    expect(
      screen.queryByRole('status', { name: 'Loading your library' })
    ).toBeNull();
  });
});

/**
 * The optimistic-favorite behaviour itself — reverting, echoing, one movie
 * across several rows — belongs to `useMovieRows` and is tested there against
 * the hook directly. What is left here is the claim only the rendered screen
 * can make: that the heart on a card is actually wired to that hook, for the
 * movie whose card was clicked.
 */
describe('MovieRows — the favorite heart', () => {
  it('fills the clicked card’s heart and saves that movie', async () => {
    serve(HOME_PAYLOAD);
    renderRows();
    await findGenreHeading('Action');

    expect(isFilled('Action')).toBe('false');

    fireEvent.click(heartIn('Action'));

    expect(isFilled('Action')).toBe('true');
    await waitFor(() => expect(favoriteSaves()).toEqual(['a1']));
  });
});

/**
 * 05 — Search + filter, Phase 4: "the Genre dropdown" (issue #36). A filter can
 * now empty the screen with nothing typed, which the search copy cannot
 * describe — it would quote an empty term back.
 */
describe('MovieRows — filters that matched nothing', () => {
  const FILTER_MISS =
    'No movies match these filters. Try a different genre or rating.';

  it('talks about the filters when nothing was typed', async () => {
    respondWithRows([], []);

    renderRows('/?rating=8-10');

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(screen.getByText(FILTER_MISS)).toBeDefined();
  });

  it('never quotes an empty search back', async () => {
    // The prototype's single string interpolates the search term always, which
    // renders as a pair of empty quotes when the box is empty.
    respondWithRows([], []);

    renderRows('/?rating=8-10');

    await screen.findByText('Nothing here');
    expect(screen.queryByText(/“”/)).toBeNull();
    expect(screen.queryByText(/Try a different search or genre/)).toBeNull();
  });

  it('quotes the term when a search is what narrowed the library', async () => {
    // With something typed, the term is the thing worth showing — a typo in it
    // is the likeliest reason for the miss.
    respondWithRows([], []);

    renderRows('/?q=lighthouse&rating=8-10');

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(
      screen.getByText(
        'No movies match “lighthouse”. Try a different search or genre.'
      )
    ).toBeDefined();
    expect(screen.queryByText(FILTER_MISS)).toBeNull();
  });

  it('keeps the empty library’s own words when nothing is filtering at all', async () => {
    respondWithRows([], []);

    renderRows('/');

    expect(await screen.findByText(/your library is empty/i)).toBeDefined();
    expect(screen.queryByText(FILTER_MISS)).toBeNull();
  });

  it('shows the row, not the miss, when the rating did match something', async () => {
    respondWithRows([LIBRARY[0]], []);

    renderRows('/?rating=8-10');

    expect(await findGenreHeading('Action')).toBeDefined();
    expect(screen.queryByText('Nothing here')).toBeNull();
  });

  it('says the same thing for a sort-and-rating miss as for a rating one', async () => {
    respondWithRows([], []);

    renderRows('/?rating=8-10&sort=a-z');

    expect(await screen.findByText(FILTER_MISS)).toBeDefined();
  });
});

// --- 05 — Search + filter, Phase 5: "the Rating dropdown" (issue #37) ---------

describe('MovieRows — a rating that matched nothing', () => {
  const FILTER_MISS =
    'No movies match these filters. Try a different genre or rating.';

  it('talks about the filters when only a rating is narrowing the library', async () => {
    // A cut-off is a filter with no term to quote, exactly like a genre.
    respondWithRows([], []);

    renderRows('/?rating=8-10');

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(screen.getByText(FILTER_MISS)).toBeDefined();
  });

  it('never quotes an empty search back', async () => {
    respondWithRows([], []);

    renderRows('/?rating=8-10');

    await screen.findByText('Nothing here');
    expect(screen.queryByText(/“”/)).toBeNull();
  });

  it('talks about the filters when a rating and an order are both set', async () => {
    respondWithRows([], []);

    renderRows('/?sort=year&rating=6-8');

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(screen.getByText(FILTER_MISS)).toBeDefined();
  });

  it('quotes the term when a search is what narrowed the library', async () => {
    respondWithRows([], []);

    renderRows('/?q=lighthouse&rating=8-10');

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(
      screen.getByText(
        'No movies match “lighthouse”. Try a different search or genre.'
      )
    ).toBeDefined();
    expect(screen.queryByText(FILTER_MISS)).toBeNull();
  });

  it('keeps the empty library’s own words for a rating the query drops', async () => {
    // A URL the filter never applied is not a filter that missed — the shelf
    // really is empty.
    respondWithRows([], []);

    renderRows('/?rating=4');

    expect(await screen.findByText(/your library is empty/i)).toBeDefined();
    expect(screen.queryByText(FILTER_MISS)).toBeNull();
  });

  it('shows the row, not the miss, when the rating did match something', async () => {
    respondWithRows([LIBRARY[0]], []);

    renderRows('/?rating=8-10');

    await findGenreHeading(LIBRARY[0].genre);
    expect(screen.queryByText('Nothing here')).toBeNull();
  });
});

/**
 * 06 — Genre page, Phase 5: "the carried sort on View all" (issue #50). The
 * **Carried sort**: the order the parent put the library in survives the route
 * change, because "View all" spells it into the link rather than leaving it in
 * hidden global state for the next screen to find. `/genre/Action` is a
 * different URL from `/`, so an order left unspoken here is an order silently
 * dropped back to Recently Added by nothing but a route change.
 *
 * The destination's path and its query string are asserted apart, because
 * "clean" is a claim about the second one on its own.
 */
describe('MovieRows — the carried sort on View all', () => {
  /**
   * A genre whose name has a space in it, so the path encoding and the carried
   * parameter are seen surviving the same click.
   */
  const SPACED: HomeRow[] = [
    {
      genre: 'Science Fiction',
      count: 4,
      movies: [makeMovie({ id: 's1', title: 'Orbital Drift' })],
    },
  ];

  /** That genre row's "View all 214 →" control. */
  function viewAllIn(genre: string) {
    return within(screen.getByRole('region', { name: genre })).getByRole(
      'button',
      { name: /view all/i }
    );
  }

  /**
   * Load the home at `url`, then press one row's "View all".
   *
   * The rows stay mounted behind the destination here, and a destination that
   * carries a different query reloads them — so the home is served durably and
   * that reload is let land, leaving the assertions about the URL alone.
   */
  async function openAll(url: string, genre: string, rows = LIBRARY) {
    serve(rows);
    renderRows(url);
    await findGenreHeading(genre);
    fireEvent.click(viewAllIn(genre));
    await act(async () => undefined);
  }

  it('carries the order the library is in into the genre page', async () => {
    await openAll('/?sort=a-z', 'Action');

    expect(pathname()).toBe('/genre/Action');
    expect(search()).toBe('?sort=a-z');
  });

  it('goes to a clean path, with no query string at all, at the default order', async () => {
    // A copied link to a default-order genre page is the screen the parent is
    // looking at, not a longhand of it.
    await openAll('/', 'Action');

    expect(pathname()).toBe('/genre/Action');
    expect(search()).toBe('');
  });

  it('still goes clean when the URL spells the default order out', async () => {
    // `?sort=recently-added` and no sort at all are the same library, so they
    // are the same destination.
    await openAll('/?sort=recently-added', 'Action');

    expect(search()).toBe('');
  });

  it('never carries an order the rows are not actually in', async () => {
    // A hand-edited or stale `?sort=` the parser drops leaves the home in the
    // default order; the link must say what the rows say, not what the URL did.
    await openAll('/?sort=nonsense', 'Action');

    expect(pathname()).toBe('/genre/Action');
    expect(search()).toBe('');
  });

  it.each(MOVIE_SORTS)(
    'carries the %s order exactly as the genre page spells it',
    async (sort) => {
      // The link is written by the same serializer the genre page reads back,
      // so a hand-assembled query string cannot pass this.
      const expected = toGenreQueryParams({ sort }).toString();

      await openAll(`/?sort=${sort}`, 'Action');

      expect(search()).toBe(expected === '' ? '' : `?${expected}`);
    }
  );

  it('leaves the search text behind', async () => {
    // A fresh, narrower search starts on the genre page; the header's own empty
    // box is what covers that.
    await openAll('/?q=comet&sort=a-z', 'Action');

    expect(search()).toBe('?sort=a-z');
  });

  it('leaves the home’s rating filter behind', async () => {
    // The genre travels in the path, and the genre page has no rating control —
    // a parameter it cannot show is one it must never be handed.
    await openAll('/?rating=8-10&sort=a-z', 'Action');

    expect(pathname()).toBe('/genre/Action');
    expect(search()).toBe('?sort=a-z');
  });

  it('encodes a genre name with a space in it and carries the order alongside', async () => {
    await openAll('/?sort=a-z', 'Science Fiction', SPACED);

    expect(pathname()).toBe('/genre/Science%20Fiction');
    expect(search()).toBe('?sort=a-z');
  });
});

/**
 * A home whose two sections agree: `Northwind` is a favorite on the shelf and a
 * favorite on its Action card. One movie per genre row, so "the heart in the
 * Action row" stays unambiguous.
 */
const SHELF_ROWS: HomeRow[] = [
  {
    genre: 'Action',
    count: 3,
    movies: [makeMovie({ id: 'a1', title: 'Northwind', isFavorite: true })],
  },
  {
    genre: 'Comedy',
    count: 2,
    movies: [makeMovie({ id: 'c1', title: 'Comet Season', isFavorite: false })],
  },
];

const SHELF_FAVORITES: Movie[] = [
  makeMovie({ id: 'a1', title: 'Northwind', isFavorite: true }),
  makeMovie({ id: 'f2', title: 'Lantern Road', isFavorite: true, genres: [] }),
];

/**
 * Serve a home whose shelf is populated, and every favorite save from
 * `onFavorite`. The suite's own `serve` answers with an empty shelf, which is
 * exactly what these tests need it not to be.
 */
function serveShelf(
  rows: HomeRow[],
  favorites: Movie[],
  onFavorite: () => Promise<Response> = () =>
    Promise.resolve(okResponse({ value: true }))
) {
  fetchMock.mockImplementation((input) => {
    const url = String(input);
    if (url.includes('/api/home')) {
      return Promise.resolve(okResponse(homePayload(rows, [], favorites)));
    }
    if (url.includes('/favorite')) {
      return onFavorite();
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

/** The Favorites shelf, once it is on screen. */
function shelf() {
  return within(screen.getByRole('region', { name: 'Favorites' }));
}

/** The heart on one movie's card on the shelf. */
function shelfHeart(title: string) {
  return within(shelf().getByRole('button', { name: title })).getByRole(
    'button',
    { name: /^favorite$/i }
  );
}

/** Every home request the screen has issued. */
function homeRequests(): string[] {
  return fetchMock.mock.calls
    .map(([input]) => String(input))
    .filter((url) => url.includes('/api/home'));
}

describe('MovieRows — pruning the shelf', () => {
  it('takes the card off the shelf the instant it is un-hearted, leaving the other favorite', async () => {
    serveShelf(SHELF_ROWS, SHELF_FAVORITES, () =>
      Promise.resolve(okResponse({ value: false }))
    );
    renderRows();
    await findGenreHeading('Action');

    expect(shelf().getByRole('button', { name: 'Northwind' })).toBeDefined();

    fireEvent.click(shelfHeart('Northwind'));

    // Gone at once, before the save has come back — and the row closes up
    // around it rather than leaving a gap.
    expect(shelf().queryByRole('button', { name: 'Northwind' })).toBeNull();
    expect(shelf().getByRole('button', { name: 'Lantern Road' })).toBeDefined();
    await waitFor(() => expect(favoriteSaves()).toEqual(['a1']));
  });

  it('empties that movie’s heart in its genre row at the same time', async () => {
    // One heart, two cards of one film. They must never disagree.
    serveShelf(SHELF_ROWS, SHELF_FAVORITES, () =>
      Promise.resolve(okResponse({ value: false }))
    );
    renderRows();
    await findGenreHeading('Action');

    expect(isFilled('Action')).toBe('true');

    fireEvent.click(shelfHeart('Northwind'));

    expect(isFilled('Action')).toBe('false');
  });

  it('fills the shelf card’s heart when the movie is hearted from its genre row', async () => {
    // The other direction: the shelf still holds the movie, so hearting it in
    // Action shows on its shelf card too.
    serveShelf(SHELF_ROWS, SHELF_FAVORITES, () =>
      Promise.resolve(okResponse({ value: false }))
    );
    renderRows();
    await findGenreHeading('Action');

    fireEvent.click(heartIn('Action'));
    expect(shelf().queryByRole('button', { name: 'Northwind' })).toBeNull();

    fireEvent.click(heartIn('Action'));

    const card = shelf().getByRole('button', { name: 'Northwind' });
    expect(
      within(card)
        .getByRole('button', { name: /^favorite$/i })
        .getAttribute('aria-pressed')
    ).toBe('true');
  });

  it('brings the card back to the shelf when the save is refused', async () => {
    serveShelf(SHELF_ROWS, SHELF_FAVORITES, () =>
      Promise.reject(new Error('network down'))
    );
    renderRows();
    await findGenreHeading('Action');

    fireEvent.click(shelfHeart('Northwind'));
    expect(shelf().queryByRole('button', { name: 'Northwind' })).toBeNull();

    // The movie was never removed from state, so the revert has something to
    // put back — on the shelf and in Action alike.
    await waitFor(() =>
      expect(shelf().getByRole('button', { name: 'Northwind' })).toBeDefined()
    );
    expect(isFilled('Action')).toBe('true');
  });

  it('hides the whole shelf when the last favorite is un-hearted', async () => {
    serveShelf(SHELF_ROWS, [SHELF_FAVORITES[0]], () =>
      Promise.resolve(okResponse({ value: false }))
    );
    renderRows();
    await findGenreHeading('Action');

    fireEvent.click(shelfHeart('Northwind'));

    // No heading over an empty carousel: the shelf goes with its last card.
    expect(screen.queryByRole('region', { name: 'Favorites' })).toBeNull();
    expect(
      screen.queryByRole('heading', { level: 2, name: 'Favorites' })
    ).toBeNull();
  });

  it('asks for the home again for neither toggle', async () => {
    serveShelf(SHELF_ROWS, SHELF_FAVORITES, () =>
      Promise.resolve(okResponse({ value: false }))
    );
    renderRows();
    await findGenreHeading('Action');
    expect(homeRequests()).toHaveLength(1);

    fireEvent.click(shelfHeart('Lantern Road'));
    fireEvent.click(heartIn('Action'));

    await waitFor(() => expect(favoriteSaves()).toEqual(['f2', 'a1']));
    // The screen edits what it is holding; it never reloads and never loses
    // the reader's place on the page.
    expect(homeRequests()).toHaveLength(1);
  });

  it('presses the shelf’s heart from the keyboard, as a genre row’s is', async () => {
    serveShelf(SHELF_ROWS, SHELF_FAVORITES, () =>
      Promise.resolve(okResponse({ value: false }))
    );
    renderRows();
    await findGenreHeading('Action');

    const heart = shelfHeart('Northwind');
    expect(heart.tagName).toBe('BUTTON');

    // Enter on the heart presses the heart. It must not open the movie behind
    // it, exactly as in a genre row.
    fireEvent.keyDown(heart, { key: 'Enter' });
    fireEvent.click(heart);

    expect(pathname()).toBe('/');
    await waitFor(() => expect(favoriteSaves()).toEqual(['a1']));
  });
});

// --- 74 — the browse home renders blank when the shelf empties -----------------

/**
 * The shelf is the one section that draws less than it holds: the hook never
 * removes an un-hearted movie from `favorites` — that is what gives a refused
 * save a card to put back — so a section of nothing but un-hearted movies has a
 * non-zero length and renders nothing at all. A guard reading raw lengths sees
 * a populated library, skips every message, and the screen goes blank.
 */
describe('MovieRows — the shelf that empties under the guard', () => {
  const FILTER_MISS =
    'No movies match these filters. Try a different genre or rating.';

  /** A home whose only populated section is the shelf, holding one favorite. */
  function serveShelfOnly() {
    serveShelf([], WATCHED_UNTAGGED_FAVORITE, () =>
      Promise.resolve(okResponse({ value: false }))
    );
  }

  /** The shelf is done loading once its own heading is on screen. */
  function findShelfHeading() {
    return screen.findByRole('heading', { name: 'Favorites' });
  }

  it('says the library is empty once the shelf’s last favorite is un-hearted', async () => {
    serveShelfOnly();
    renderRows();
    await findShelfHeading();

    fireEvent.click(shelfHeart('Harbour Lights'));

    expect(await screen.findByText(/your library is empty/i)).toBeDefined();
  });

  it('quotes the search back when a term is what narrowed the library to that shelf', async () => {
    // The typed term still wins over the empty-library copy: a miss is a
    // working library and a term that missed.
    serveShelfOnly();
    renderRows('/?q=harbour');
    await findShelfHeading();

    fireEvent.click(shelfHeart('Harbour Lights'));

    expect(
      await screen.findByText(
        'No movies match “harbour”. Try a different search or genre.'
      )
    ).toBeDefined();
  });

  it('names the filters when a rating is what narrowed it', async () => {
    serveShelfOnly();
    renderRows('/?rating=4-6');
    await findShelfHeading();

    fireEvent.click(shelfHeart('Harbour Lights'));

    expect(await screen.findByText(FILTER_MISS)).toBeDefined();
  });

  it('puts the card back, and keeps the message away, when the save is refused', async () => {
    // The revert is what the never-remove behaviour exists for, and the
    // message must not be showing over a shelf that came back.
    serveShelf([], WATCHED_UNTAGGED_FAVORITE, () =>
      Promise.reject(new Error('network down'))
    );
    renderRows();
    await findShelfHeading();

    fireEvent.click(shelfHeart('Harbour Lights'));

    await waitFor(() =>
      expect(
        shelf().getByRole('button', { name: 'Harbour Lights' })
      ).toBeDefined()
    );
    expect(screen.queryByText(/your library is empty/i)).toBeNull();
  });
});

// --- Touch-up: a heart from a genre row reaches the shelf ---------------------

/**
 * A server that remembers hearts: every save it accepts changes what the next
 * `GET /api/home` answers, the shelf in `rows`' own order. `Northwind` and
 * `Comet Season` start un-hearted, so the shelf starts absent — the screen the
 * family was looking at when the heart did nothing to it.
 */
function serveRemembering(
  onFavorite: (id: string, value: boolean) => Promise<Response> = (
    _id,
    value
  ) => Promise.resolve(okResponse({ value }))
) {
  const hearted = new Set<string>();
  const rows: HomeRow[] = [
    {
      genre: 'Action',
      count: 1,
      movies: [makeMovie({ id: 'a1', title: 'Northwind' })],
    },
    {
      genre: 'Comedy',
      count: 1,
      movies: [makeMovie({ id: 'c1', title: 'Comet Season' })],
    },
  ];

  fetchMock.mockImplementation((input, init) => {
    const url = String(input);
    if (url.includes('/api/home')) {
      const now = rows.map((row) => ({
        ...row,
        movies: row.movies.map((movie) => ({
          ...movie,
          isFavorite: hearted.has(movie.id),
        })),
      }));
      const favorites = now
        .flatMap((row) => row.movies)
        .filter((movie) => movie.isFavorite);
      return Promise.resolve(okResponse(homePayload(now, [], favorites)));
    }
    const favorite = /\/api\/movies\/(.+)\/favorite/.exec(url);
    if (favorite) {
      const id = decodeURIComponent(favorite[1]);
      const { value } = JSON.parse(String(init?.body)) as { value: boolean };
      return onFavorite(id, value).then((response) => {
        if (response.ok) {
          if (value) {
            hearted.add(id);
          } else {
            hearted.delete(id);
          }
        }
        return response;
      });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

describe('MovieRows — a heart from a genre row reaches the shelf', () => {
  it('draws the Favorites row the moment a movie is hearted in its genre row', async () => {
    serveRemembering(() => new Promise<Response>(() => undefined));
    renderRows();
    await findGenreHeading('Action');
    expect(screen.queryByRole('region', { name: 'Favorites' })).toBeNull();

    fireEvent.click(heartIn('Action'));

    expect(shelf().getByRole('button', { name: 'Northwind' })).toBeDefined();
  });

  it('keeps it on the shelf once the save is confirmed and the home is read again', async () => {
    serveRemembering();
    renderRows();
    await findGenreHeading('Action');

    fireEvent.click(heartIn('Action'));

    await waitFor(() => expect(homeRequests()).toHaveLength(2));
    await waitFor(() =>
      expect(shelf().getByRole('button', { name: 'Northwind' })).toBeDefined()
    );
    expect(isFilled('Action')).toBe('true');
  });

  it('puts a second heart at the front of the shelf, ahead of the first', async () => {
    serveRemembering(() => new Promise<Response>(() => undefined));
    renderRows();
    await findGenreHeading('Action');

    fireEvent.click(heartIn('Action'));
    fireEvent.click(heartIn('Comedy'));

    const titles = shelf()
      .getAllByRole('button', { name: /^(Northwind|Comet Season)$/ })
      .map((card) => card.getAttribute('aria-label') ?? card.textContent);
    expect(titles).toEqual(['Comet Season', 'Northwind']);
  });

  it('takes the shelf away again when the save is refused', async () => {
    serveRemembering(() => Promise.reject(new Error('network down')));
    renderRows();
    await findGenreHeading('Action');

    fireEvent.click(heartIn('Action'));
    expect(shelf().getByRole('button', { name: 'Northwind' })).toBeDefined();

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Favorites' })).toBeNull()
    );
    expect(isFilled('Action')).toBe('false');
  });
});

/**
 * 26 — TMDB ratings (issue #370): on the Movies tab, an unrated, synced film
 * draws TMDB's stars on every poster card — the genre rows and the Favorites
 * shelf — while the preference is on, and a flip redraws the loaded cards.
 * Off, or before the read lands, the cards draw as before. The Continue card
 * draws no stars and is unchanged.
 */
describe('MovieRows — TMDB ratings on the cards', () => {
  function preference(tmdbRatings: boolean | null) {
    return makeDisplayPreferenceApi({ tmdbRatings });
  }

  function tree(tmdbRatings: boolean | null) {
    return (
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider theme={theme}>
          <DisplayPreferenceContext.Provider value={preference(tmdbRatings)}>
            <SnackbarProvider>
              <MovieRows />
            </SnackbarProvider>
          </DisplayPreferenceContext.Provider>
        </ThemeProvider>
      </MemoryRouter>
    );
  }

  const SYNCED = makeMovie({
    id: 'a1',
    title: 'Northwind',
    rating: null,
    tmdbScore: 7.4,
  });

  function serveSynced() {
    respondWithRows(
      [{ genre: 'Action', count: 1, movies: [SYNCED] }],
      [],
      [{ ...SYNCED, isFavorite: true }]
    );
  }

  it('draws the TMDB tag on the genre row card and the Favorites card while on', async () => {
    serveSynced();

    render(tree(true));
    await findGenreHeading('Action');

    const action = screen.getByRole('region', { name: 'Action' });
    const favorites = screen.getByRole('region', { name: 'Favorites' });
    expect(within(action).getByText('TMDB')).toBeTruthy();
    expect(within(action).getByText('7.4')).toBeTruthy();
    expect(within(favorites).getByText('TMDB')).toBeTruthy();
  });

  it('draws every card as before while the preference is off', async () => {
    serveSynced();

    render(tree(false));
    await findGenreHeading('Action');

    expect(screen.queryByText('TMDB')).toBeNull();
    expect(screen.queryByText('7.4')).toBeNull();
  });

  it('draws every card as before until the preference lands', async () => {
    serveSynced();

    render(tree(null));
    await findGenreHeading('Action');

    expect(screen.queryByText('TMDB')).toBeNull();
    expect(screen.queryByText('7.4')).toBeNull();
  });

  it('redraws the loaded cards on a flip, without reading home again', async () => {
    serveSynced();

    const { rerender } = render(tree(false));
    await findGenreHeading('Action');
    const reads = fetchMock.mock.calls.length;

    rerender(tree(true));

    const action = screen.getByRole('region', { name: 'Action' });
    expect(await within(action).findByText('TMDB')).toBeTruthy();
    expect(fetchMock.mock.calls.length).toBe(reads);
  });

  it('leaves the Continue card unchanged while on', async () => {
    const started = {
      ...SYNCED,
      runtimeMinutes: 100,
      resumePositionSeconds: 1500,
      status: 'in-progress' as const,
    };
    respondWithRows(
      [{ genre: 'Action', count: 1, movies: [SYNCED] }],
      [started]
    );

    render(tree(true));
    await findGenreHeading('Action');

    const continuing = screen.getByRole('region', {
      name: 'Continue Watching',
    });
    expect(within(continuing).queryByText('TMDB')).toBeNull();
    expect(drawnStars(continuing)).toHaveLength(0);
  });
});

describe('MovieRows: the Other row', () => {
  /**
   * The genre-less films the home read answers in `other`. Its `genre` is
   * deliberately blank: the title is this screen's to draw, not the payload's.
   */
  const OTHER: HomeRow = {
    genre: '',
    count: 2,
    movies: [
      makeMovie({ id: 'o1', title: 'Loose Reel', genres: [] }),
      makeMovie({ id: 'o2', title: 'Attic Tape', genres: [] }),
    ],
  };

  /** Serve the home with `rows` and `other`, durably, for this whole test. */
  function serveWithOther(rows: HomeRow[], other: HomeRow | null) {
    fetchMock.mockImplementation((input) => {
      const url = String(input);
      if (url.includes('/api/home')) {
        return Promise.resolve(
          okResponse({ continueWatching: [], favorites: [], rows, other })
        );
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    });
  }

  it('draws it last, titled Other movies, after every genre row', async () => {
    serveWithOther(LIBRARY, OTHER);

    renderRows();

    await findGenreHeading('Other movies');
    const headings = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent);

    expect(headings).toEqual(['Action', 'Comedy', 'Drama', 'Other movies']);
  });

  it('holds the genre-less films as cards', async () => {
    serveWithOther(LIBRARY, OTHER);

    renderRows();

    await findGenreHeading('Other movies');
    const other = within(screen.getByRole('region', { name: 'Other movies' }));
    expect(other.getAllByText('Loose Reel').length).toBeGreaterThan(0);
    expect(other.getAllByText('Attic Tape').length).toBeGreaterThan(0);
  });

  it('opens /genre-less from its View all', async () => {
    serveWithOther(LIBRARY, OTHER);

    renderRows();

    await findGenreHeading('Other movies');
    fireEvent.click(
      within(screen.getByRole('region', { name: 'Other movies' })).getByRole(
        'button',
        { name: /view all/i }
      )
    );
    await act(async () => undefined);

    expect(pathname()).toBe('/genre-less');
  });

  it('shows a library of only genre-less films instead of calling it empty', async () => {
    serveWithOther([], OTHER);

    renderRows();

    expect(await findGenreHeading('Other movies')).toBeDefined();
    expect(screen.queryByText(/your library is empty/i)).toBeNull();
  });

  it('shows the row, not the miss, when a search matched only genre-less films', async () => {
    serveWithOther([], OTHER);

    renderRows('/?q=loose');

    expect(await findGenreHeading('Other movies')).toBeDefined();
    expect(screen.queryByText(/nothing here/i)).toBeNull();
  });

  it('draws the row for a payload holding one, and nothing for null', async () => {
    serveWithOther(LIBRARY, OTHER);
    const first = renderRows();
    expect(await findGenreHeading('Other movies')).toBeDefined();
    first.unmount();

    serveWithOther(LIBRARY, null);
    renderRows();

    await findGenreHeading('Action');
    expect(screen.queryByRole('heading', { name: 'Other movies' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Other movies' })).toBeNull();
  });
});

/**
 * 87, Continue edit, Phase 2 (issue #816): a removal wired from the card to the
 * film's route, and the home read again behind the **Skeleton latch**.
 */
describe('MovieRows: removing a film from Continue Watching', () => {
  /** Two films in the row, the save answered by `onSave`, later reads by `later`. */
  function serveRemoval(onSave: () => Promise<Response>, later: Movie[]) {
    let reads = 0;
    fetchMock.mockImplementation((input) => {
      const url = String(input);
      if (url.includes('/api/home')) {
        reads += 1;
        return Promise.resolve(
          okResponse(homePayload(LIBRARY, reads === 1 ? IN_PROGRESS : later))
        );
      }
      if (url.endsWith('/continue-removed')) {
        return onSave();
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    });
  }

  const continueRow = () =>
    within(screen.getByRole('region', { name: 'Continue Watching' }));

  function removeNorthwind() {
    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Continue Watching' })
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove “Northwind” from Continue Watching',
      })
    );
  }

  it('saves it to the film’s route, then reads the home again with the screen kept', async () => {
    let answer: (response: Response) => void = () => undefined;
    serveRemoval(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
      [IN_PROGRESS[1]]
    );
    renderRows();
    await findGenreHeading('Action');

    removeNorthwind();

    expect(continueRow().queryByText('Northwind')).toBeNull();
    expect(continueRow().getByText('Quiet Harbor')).toBeDefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1];
    expect(String(url)).toBe('/api/movies/a1/continue-removed');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ value: true });

    await act(async () => answer(okResponse({ value: true })));

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[2][0])).toContain('/api/home');
    expect(
      screen.queryByRole('status', { name: 'Loading your library' })
    ).toBeNull();
    expect(continueRow().queryByText('Northwind')).toBeNull();
    // Still in edit mode, and the film still in its genre row.
    expect(
      screen.getByRole('button', { name: 'Done editing Continue Watching' })
    ).toBeDefined();
    expect(
      within(screen.getByRole('region', { name: 'Action' })).getAllByText(
        'Northwind'
      ).length
    ).toBeGreaterThan(0);
  });

  it('puts the card back when the save is refused', async () => {
    serveRemoval(() => Promise.resolve(serverErrorResponse()), IN_PROGRESS);
    renderRows();
    await findGenreHeading('Action');

    removeNorthwind();
    expect(continueRow().queryByText('Northwind')).toBeNull();

    expect(await continueRow().findByText('Northwind')).toBeDefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  /** Phase 3 (issue #817): the row's last title, taken out and undone. */
  it('brings the row back still in edit mode when its last title is undone', async () => {
    const saved: unknown[] = [];
    let inRow = true;
    fetchMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url.includes('/api/home')) {
        return Promise.resolve(
          okResponse(homePayload(LIBRARY, inRow ? [IN_PROGRESS[0]] : []))
        );
      }
      if (url === '/api/movies/a1/continue-removed') {
        const body = JSON.parse(String(init?.body)) as { value: boolean };
        saved.push(body);
        inRow = !body.value;
        return Promise.resolve(okResponse(body));
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    });
    renderRows();
    await findGenreHeading('Action');

    removeNorthwind();
    const undo = await screen.findByRole('button', { name: 'Undo' });
    expect(
      screen.getByText('Removed “Northwind” from Continue Watching.')
    ).toBeDefined();
    expect(
      screen.queryByRole('region', { name: 'Continue Watching' })
    ).toBeNull();

    fireEvent.click(undo);

    expect(
      await screen.findByRole('button', {
        name: 'Remove “Northwind” from Continue Watching',
      })
    ).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Done editing Continue Watching' })
    ).toBeDefined();
    expect(saved).toEqual([{ value: true }, { value: false }]);
  });
});
