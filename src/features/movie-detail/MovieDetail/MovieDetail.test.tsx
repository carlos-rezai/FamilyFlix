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
import {
  MemoryRouter,
  Route,
  Routes,
  useNavigate,
  type MemoryRouterProps,
} from 'react-router-dom';

import { MovieDetail } from './MovieDetail';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import type { Movie } from '@/types';
import {
  LocationProbe,
  pathname,
  search,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { paintedBackgrounds } from '@/test-support/paintedBackgrounds/paintedBackgrounds';
import {
  noContentResponse,
  notFoundResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { stubImage } from '@/test-support/stubImage/stubImage';

const SYNOPSIS =
  'A lighthouse keeper on a fading coast takes in a runaway girl, and the two ' +
  'slowly rebuild a family out of the wreckage of the season.';

/**
 * The specimen this screen is written against — a movie with everything the
 * detail page renders: a synopsis long enough to clamp, a director, a cast, and
 * two genres. The shared builder's default has none of them, and a page test
 * cannot assert what a record does not carry.
 */
function makeNorthwind(overrides: Partial<Movie> = {}): Movie {
  return makeMovie({
    title: 'Northwind',
    year: 1994,
    runtimeMinutes: 128,
    synopsis: SYNOPSIS,
    director: 'Michael Rowe',
    cast: ['Ana Vega', 'Tomas Bell'],
    videoPath: 'Northwind/northwind.mp4',
    genres: [
      { id: 'g1', name: 'Drama' },
      { id: 'g2', name: 'Thriller' },
    ],
    ...overrides,
  });
}

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

/**
 * jsdom does no layout, so a clamped `ExpandableText` never reports overflow and
 * never offers its toggle. Reporting overflow for everything is what makes
 * "there is no synopsis block at all" testable: any `ExpandableText` mounted
 * under these stubs — even one handed an empty string — would show a "Read
 * more", so the absence of that toggle is proof the component was never
 * rendered rather than proof it happened to fit.
 */
const OVERFLOWING_LAYOUT = { scrollHeight: 320, clientHeight: 100 };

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

/** Answer the movie request with one record. */
function serveMovie(overrides: Partial<Movie> = {}) {
  fetchMock.mockImplementation((input) => {
    const url = String(input);
    if (url.includes('/api/movies/')) {
      return Promise.resolve(okResponse(makeNorthwind(overrides)));
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

/**
 * Answer the movie request with one record, and every save with the value it
 * was asked to store — the ordinary case, where the server agrees.
 */
function serveMovieAndSaves(overrides: Partial<Movie> = {}) {
  fetchMock.mockImplementation((input, init) => {
    const method = (init?.method ?? 'GET').toUpperCase();

    if (String(input) === '/api/playlists') {
      return Promise.resolve(okResponse([]));
    }
    if (method === 'GET') {
      return Promise.resolve(okResponse(makeNorthwind(overrides)));
    }
    const body = JSON.parse(String(init?.body)) as { value: unknown };
    return Promise.resolve(okResponse({ value: body.value }));
  });
}

/** Answer the movie request, and refuse every save. */
function serveMovieAndFailSaves(overrides: Partial<Movie> = {}) {
  fetchMock.mockImplementation((input, init) => {
    if (String(input) === '/api/playlists') {
      return Promise.resolve(okResponse([]));
    }
    if ((init?.method ?? 'GET').toUpperCase() === 'GET') {
      return Promise.resolve(okResponse(makeNorthwind(overrides)));
    }
    return Promise.reject(new Error(`Save refused: ${String(input)}`));
  });
}

/** Every write this screen issued, as url plus the body it carried. */
function writes() {
  return fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET').toUpperCase() !== 'GET')
    .map(([input, init]) => ({
      url: String(input),
      body: JSON.parse(String(init?.body)) as unknown,
    }));
}

/**
 * The one control `LocationProbe` does not offer: a step *forward* through
 * history, for the test that walks back onto a page whose movie is gone.
 */
function ForwardProbe() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(1)}>
      Forward
    </button>
  );
}

function renderDetail(
  id = 'm1',
  initialEntries: MemoryRouterProps['initialEntries'] = [`/movie/${id}`]
) {
  return render(
    <MemoryRouter
      initialEntries={initialEntries}
      initialIndex={initialEntries.length - 1}
    >
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <Routes>
            <Route path="/" element={<h1>Your library</h1>} />
            <Route path="/movie/:id" element={<MovieDetail />} />
            {/* Stand-ins for the two placeholder screens, so this test can see
              where a control sent the router without depending on their copy. */}
            <Route path="/movie/:id/play" element={<h1>Player</h1>} />
            <Route path="/add" element={<h1>Add a movie</h1>} />
          </Routes>
        </SnackbarProvider>
      </ThemeProvider>
      <LocationProbe />
      <ForwardProbe />
    </MemoryRouter>
  );
}

/** The screen is done loading once the movie's own heading is on it. */
function findTitle(title: string) {
  return screen.findByRole('heading', { level: 1, name: title });
}

/**
 * Every element rendering a lone meta separator. The rule under test is
 * arithmetic — one separator *between* each pair of surviving segments — so a
 * dangling one shows up as a count that doesn't match the segments beside it.
 */
function separators() {
  return screen.queryAllByText((content) => /^[·•]$/.test(content.trim()));
}

/**
 * The rating segment's ten **Half-star segments**. They are controls now rather
 * than glyph text — the meta line renders a `RatingPicker` where its
 * `StarRating` used to sit — and the picker's own group is what tells them
 * apart from Play, the two circles and the ⋯ trigger. Each says what it
 * would set, but a name is not how a parent aims at one, so the tests below
 * still ask for a position in the row.
 */
function starButtons() {
  const strip = screen.queryByRole('group', { name: 'Your rating' });

  return strip === null ? [] : within(strip).queryAllByRole('button');
}

/** One segment, 1–10 from the left: 7 is the fourth star's left half. */
function starSegment(nth: number): HTMLElement {
  const found = starButtons()[nth - 1];

  if (found === undefined) {
    throw new Error(
      `No segment ${nth} — the meta line drew ${starButtons().length} of them.`
    );
  }
  return found;
}

describe('MovieDetail — the movie on screen', () => {
  it('loads the movie named by the URL and gives it the page heading', async () => {
    serveMovie();

    renderDetail('m1');

    expect(await findTitle('Northwind')).toBeDefined();
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/movies/m1');
  });

  it('renders the year, the runtime, and the stars beside the title', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByText('1994')).toBeDefined();
    expect(screen.getByText('2h 8m')).toBeDefined();
    expect(starButtons()).toHaveLength(10);
    expect(screen.getByText('8.0 / 10')).toBeDefined();
  });

  it('renders one chip per genre', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByText('Drama')).toBeDefined();
    expect(screen.getByText('Thriller')).toBeDefined();
  });

  it('renders the synopsis, clamped with a toggle when it overflows', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByText(SYNOPSIS)).toBeDefined();
    expect(screen.getByRole('button', { name: /read more/i })).toBeDefined();
  });

  it('renders the director and the cast below the synopsis', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByText('Director')).toBeDefined();
    expect(screen.getByText('Michael Rowe')).toBeDefined();
    expect(screen.getByText('Cast')).toBeDefined();
    expect(screen.getByText('Ana Vega, Tomas Bell')).toBeDefined();
  });
});

/**
 * A separator belongs *between* two surviving segments. A gap in the maintainer's
 * metadata must never put a bullet with nothing on one side of it on the
 * parents' screen.
 */
describe('MovieDetail — the meta line', () => {
  it('writes one separator between the three segments when all three survive', async () => {
    serveMovie({ year: 1994, runtimeMinutes: 128, rating: 8 });

    renderDetail();
    await findTitle('Northwind');

    expect(separators()).toHaveLength(2);
  });

  it('shows the runtime and the stars cleanly when the year is missing', async () => {
    serveMovie({ year: null, runtimeMinutes: 128, rating: 8 });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByText('2h 8m')).toBeDefined();
    expect(starButtons().length).toBeGreaterThan(0);
    expect(separators()).toHaveLength(1);
  });

  it('shows the year and the stars cleanly when the runtime is unknown', async () => {
    serveMovie({ year: 1994, runtimeMinutes: null, rating: 8 });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByText('1994')).toBeDefined();
    expect(separators()).toHaveLength(1);
  });

  it('shows the stars alone, and no separator at all, when neither year nor runtime survives', async () => {
    serveMovie({ year: null, runtimeMinutes: null, rating: 8 });

    renderDetail();
    await findTitle('Northwind');

    expect(starButtons().length).toBeGreaterThan(0);
    expect(separators()).toHaveLength(0);
  });

  it('shows the picker, not a gap, for an unrated movie', async () => {
    // The `04-movie-detail` Q10 retraction. Q10's worry was the "0.0" an empty
    // five would print, which is what the `Not rated` label exists to keep off
    // the page; the stars themselves are an invitation, and a maintainer
    // scanning the page never has to wonder whether a missing control means
    // unrated or means broken.
    serveMovie({ rating: null });

    renderDetail();
    await findTitle('Northwind');

    expect(starButtons()).toHaveLength(10);
    expect(screen.getByText(/not rated/i)).toBeDefined();
    expect(screen.queryByText('0.0 / 10')).toBeNull();
    // Three segments survive whatever the rating is, so two separators do.
    expect(separators()).toHaveLength(2);
  });

  it('shows the unrated picker alone when neither year nor runtime survives', async () => {
    // The permanent segment as the only survivor: a bullet in front of it
    // would have nothing on its left.
    serveMovie({ year: null, runtimeMinutes: null, rating: null });

    renderDetail();
    await findTitle('Northwind');

    expect(starButtons()).toHaveLength(10);
    expect(separators()).toHaveLength(0);
  });

  it('puts exactly one separator between a year and an unrated picker', async () => {
    serveMovie({ year: 1994, runtimeMinutes: null, rating: null });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByText('1994')).toBeDefined();
    expect(starButtons()).toHaveLength(10);
    expect(separators()).toHaveLength(1);
  });

  it('still shows an empty star row reading 0.0 for a movie stored at zero', async () => {
    // A real zero keeps its segment and its number: the picker distinguishes
    // "scored nothing" from "not scored" that its label alone never could.
    serveMovie({ rating: 0 });

    renderDetail();
    await findTitle('Northwind');

    expect(starButtons()).toHaveLength(10);
    expect(screen.getByText('0.0 / 10')).toBeDefined();
    expect(separators()).toHaveLength(2);
  });

  it('marks a finished movie Watched beside the meta line', async () => {
    serveMovie({ watched: true });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.queryAllByText(/watched/i).length).toBeGreaterThan(0);
  });

  it('says nothing about watching for a movie that has not been finished', async () => {
    serveMovie({ watched: false });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.queryAllByText(/watched/i)).toHaveLength(0);
  });
});

describe('MovieDetail — a movie with no synopsis', () => {
  it('renders no synopsis block at all — not an empty clamped box, not a toggle with nothing to toggle', async () => {
    serveMovie({ synopsis: null });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.queryByRole('button', { name: /read more/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /show less/i })).toBeNull();
    // The rest of the page is unaffected — only the block is gone.
    expect(screen.getByText('Michael Rowe')).toBeDefined();
  });
});

describe('MovieDetail — the credits row', () => {
  it('shows "—" for a missing director while keeping the cast beside it', async () => {
    serveMovie({ director: null, cast: ['Ana Vega', 'Tomas Bell'] });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByText('Director')).toBeDefined();
    expect(screen.getByText('—')).toBeDefined();
    expect(screen.getByText('Ana Vega, Tomas Bell')).toBeDefined();
  });

  it('shows "—" for an empty cast while keeping the director beside it', async () => {
    serveMovie({ director: 'Michael Rowe', cast: [] });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByText('Michael Rowe')).toBeDefined();
    expect(screen.getByText('Cast')).toBeDefined();
    expect(screen.getByText('—')).toBeDefined();
  });

  it('omits the row entirely when both the director and the cast are missing', async () => {
    serveMovie({ director: null, cast: [] });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.queryByText('Director')).toBeNull();
    expect(screen.queryByText('Cast')).toBeNull();
    expect(screen.queryByText('—')).toBeNull();
  });
});

/**
 * A missing poster is a style, not a broken image: the gradient is captioned
 * with the movie's tag and title. Real artwork is never covered by text that
 * duplicates the heading beside it.
 */
describe('MovieDetail — artwork and the gradient fallback', () => {
  it('captions the gradient with the movie’s tag and title when there is no poster', async () => {
    serveMovie({ posterPath: null, year: 1994 });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByText('Drama · 1994')).toBeDefined();
    // Once as the page heading, once overlaid on the placeholder art.
    expect(screen.getAllByText('Northwind')).toHaveLength(2);
  });

  it('leaves real artwork uncovered — no tag, and the title only in the heading', async () => {
    serveMovie({ posterPath: 'northwind/poster.jpg' });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.queryByText('Drama · 1994')).toBeNull();
    expect(screen.getAllByText('Northwind')).toHaveLength(1);
  });
});

/**
 * 28 — Default poster, Phase 2 (issue #255): the poster frame's caption
 * follows whether there is a **poster**, not whether there is any art. A film
 * with a backdrop and no poster gets the captioned Default poster — its tag,
 * its title and the **Wordmark** — in front of the backdrop, which itself stays
 * without a Wordmark. A real poster is never captioned and never branded.
 */
describe('MovieDetail — the Default poster in the poster frame', () => {
  // The backdrop waits on a decode jsdom's `Image` cannot give.
  stubImage();

  it('captions a backdrop-only film’s poster frame and draws the Wordmark there', async () => {
    serveMovie({ posterPath: null, backdropPath: 'northwind/backdrop.jpg' });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByText('Drama · 1994')).toBeDefined();
    // Once as the page heading, once as the poster's caption.
    expect(screen.getAllByText('Northwind')).toHaveLength(2);
    // One Wordmark — the poster frame's; the backdrop carries none.
    expect(screen.getAllByText('Family')).toHaveLength(1);
    expect(screen.getAllByText('Flix')).toHaveLength(1);
  });

  it('draws the Wordmark on a film with neither a poster nor a backdrop', async () => {
    serveMovie({ posterPath: null, backdropPath: null });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getAllByText('Flix')).toHaveLength(1);
  });

  it('draws neither the caption nor the Wordmark over a real poster', async () => {
    serveMovie({
      posterPath: 'northwind/poster.jpg',
      backdropPath: 'northwind/backdrop.jpg',
    });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.queryByText('Drama · 1994')).toBeNull();
    expect(screen.getAllByText('Northwind')).toHaveLength(1);
    expect(screen.queryByText('Family')).toBeNull();
    expect(screen.queryByText('Flix')).toBeNull();
  });
});

/**
 * The row's navigation half. Play is the most obvious thing on the screen and
 * the honest one: it opens the player's URL and touches nothing about the movie,
 * because only the player writes playback state.
 */
describe('MovieDetail — the action row', () => {
  it('offers Play for a movie nobody has started', async () => {
    serveMovie({
      resumePositionSeconds: 0,
      watched: false,
      status: 'unwatched',
    });

    renderDetail();
    await findTitle('Northwind');

    expect(screen.getByRole('button', { name: 'Play' })).toBeDefined();
  });

  it('says where it resumes for a movie left part-way in', async () => {
    serveMovie({
      resumePositionSeconds: 3120,
      watched: false,
      status: 'in-progress',
    });

    renderDetail();
    await findTitle('Northwind');

    expect(
      screen.getByRole('button', { name: 'Resume · 52:00' })
    ).toBeDefined();
  });

  it('opens the player at this movie’s own URL', async () => {
    serveMovie();

    renderDetail('m1');
    await findTitle('Northwind');

    fireEvent.click(screen.getByRole('button', { name: 'Play' }));

    expect(pathname()).toBe('/movie/m1/play');
  });

  it('writes nothing when Play is clicked — no watch state, no resume position', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));

    // The film's load, and the Playlist button's read of the playlists, are
    // the only requests this screen has any business making.
    expect(
      fetchMock.mock.calls
        .map(([input]) => String(input))
        .filter((url) => url !== '/api/playlists')
    ).toEqual(['/api/movies/m1']);
    const writes = fetchMock.mock.calls.filter(
      ([, init]) => (init?.method ?? 'GET') !== 'GET'
    );
    expect(writes).toHaveLength(0);
  });
});

/**
 * The row's writing half — the two circles beside Play. Both fill before the
 * save is confirmed, because a toggle that waits for a round trip reads as a
 * click that didn't land; and both put themselves back if the save fails,
 * because the page must never claim something is saved that isn't.
 *
 * They are found by their accessible names, which are the prototype's own tips
 * — the label *is* the state, so a parent using a screen reader is told which
 * way the next click goes rather than just that a button exists.
 */
describe('MovieDetail — the two toggles', () => {
  const MARK_WATCHED = /mark as watched/i;
  const UNMARK_WATCHED = /watched, click to unmark/i;
  const ADD_FAVORITE = /add to favorites/i;
  const REMOVE_FAVORITE = /in favorites, click to remove/i;

  /** The "✓ Watched" pill beside the meta line, or nothing. */
  function watchedBadge() {
    return screen.queryByText(/✓\s*watched/i);
  }

  it('offers to mark an unwatched movie, and shows no badge yet', async () => {
    serveMovieAndSaves({ watched: false });

    renderDetail();
    await findTitle('Northwind');

    const toggle = screen.getByRole('button', { name: MARK_WATCHED });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(watchedBadge()).toBeNull();
  });

  it('fills the circle immediately when it is clicked, and the badge agrees', async () => {
    serveMovieAndSaves({ watched: false });

    renderDetail();
    await findTitle('Northwind');
    fireEvent.click(screen.getByRole('button', { name: MARK_WATCHED }));

    // Synchronously after the click — nothing has been awaited, so no save has
    // had the chance to confirm this.
    const toggle = screen.getByRole('button', { name: UNMARK_WATCHED });
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(watchedBadge()).not.toBeNull();
  });

  it('un-marks a movie marked by mistake', async () => {
    serveMovieAndSaves({ watched: true });

    renderDetail();
    await findTitle('Northwind');
    expect(watchedBadge()).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: UNMARK_WATCHED }));

    expect(screen.getByRole('button', { name: MARK_WATCHED })).toBeDefined();
    expect(watchedBadge()).toBeNull();
  });

  it('saves the watched flag to this movie’s watched route', async () => {
    serveMovieAndSaves({ watched: false });

    renderDetail('m1');
    await findTitle('Northwind');
    fireEvent.click(screen.getByRole('button', { name: MARK_WATCHED }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].url).toBe('/api/movies/m1/watched');
    expect(writes()[0].body).toEqual({ value: true });
  });

  it('stops offering a resume point once the movie is marked watched', async () => {
    // Marking watched clears the resume position — the button must not keep
    // offering 52:00 the server has already discarded.
    serveMovieAndSaves({
      watched: false,
      resumePositionSeconds: 3120,
      status: 'in-progress',
    });

    renderDetail();
    await findTitle('Northwind');
    expect(
      screen.getByRole('button', { name: 'Resume · 52:00' })
    ).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: MARK_WATCHED }));

    expect(screen.getByRole('button', { name: 'Play' })).toBeDefined();
    expect(screen.queryByRole('button', { name: /resume/i })).toBeNull();
  });

  it('puts the watched circle back when the save is refused', async () => {
    serveMovieAndFailSaves({ watched: false });

    renderDetail();
    await findTitle('Northwind');
    fireEvent.click(screen.getByRole('button', { name: MARK_WATCHED }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: MARK_WATCHED })).toBeDefined()
    );
    expect(watchedBadge()).toBeNull();
    // The failure costs the toggle, not the page.
    expect(screen.getByRole('heading', { level: 1, name: 'Northwind' }));
  });

  it('arrives with the heart already filled for a movie favorited on the shelf', async () => {
    serveMovieAndSaves({ isFavorite: true });

    renderDetail();
    await findTitle('Northwind');

    const heart = screen.getByRole('button', { name: REMOVE_FAVORITE });
    expect(heart.getAttribute('aria-pressed')).toBe('true');
  });

  it('fills the heart immediately when it is clicked', async () => {
    serveMovieAndSaves({ isFavorite: false });

    renderDetail();
    await findTitle('Northwind');
    fireEvent.click(screen.getByRole('button', { name: ADD_FAVORITE }));

    const heart = screen.getByRole('button', { name: REMOVE_FAVORITE });
    expect(heart.getAttribute('aria-pressed')).toBe('true');
  });

  it('saves the favorite through the same route the shelf writes to', async () => {
    serveMovieAndSaves({ isFavorite: false });

    renderDetail('m1');
    await findTitle('Northwind');
    fireEvent.click(screen.getByRole('button', { name: ADD_FAVORITE }));

    // One flag, one route — which is what makes the shelf agree when the
    // parent goes back to it.
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].url).toBe('/api/movies/m1/favorite');
    expect(writes()[0].body).toEqual({ value: true });
  });

  it('empties the heart again for a movie taken out of Favorites', async () => {
    serveMovieAndSaves({ isFavorite: true });

    renderDetail();
    await findTitle('Northwind');
    fireEvent.click(screen.getByRole('button', { name: REMOVE_FAVORITE }));

    await waitFor(() => expect(writes()[0].body).toEqual({ value: false }));
    expect(screen.getByRole('button', { name: ADD_FAVORITE })).toBeDefined();
  });

  it('puts the heart back when the save is refused', async () => {
    serveMovieAndFailSaves({ isFavorite: false });

    renderDetail();
    await findTitle('Northwind');
    fireEvent.click(screen.getByRole('button', { name: ADD_FAVORITE }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: ADD_FAVORITE })).toBeDefined()
    );
  });

  it('leaves the other toggle alone — one click writes one flag', async () => {
    serveMovieAndSaves({ watched: false, isFavorite: false });

    renderDetail();
    await findTitle('Northwind');
    fireEvent.click(screen.getByRole('button', { name: ADD_FAVORITE }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].url).toContain('/favorite');
    expect(screen.getByRole('button', { name: MARK_WATCHED })).toBeDefined();
    expect(watchedBadge()).toBeNull();
  });

  it('is reachable without a mouse — both circles take focus', async () => {
    serveMovieAndSaves();

    renderDetail();
    await findTitle('Northwind');

    const watched = screen.getByRole('button', { name: MARK_WATCHED });
    watched.focus();
    expect(document.activeElement).toBe(watched);

    const favorite = screen.getByRole('button', { name: ADD_FAVORITE });
    favorite.focus();
    expect(document.activeElement).toBe(favorite);
  });
});

/**
 * The ⋯ menu. It ships with one item: Delete is not designed, and a red row that
 * closes the menu and does nothing is worse than no row at all.
 */
/**
 * The page's third write, and the only one on the meta line. Same bargain as
 * the two circles: the stars move on the click rather than on the save, and the
 * hook puts them back if the route refuses — a picker that waited for a round
 * trip would read as a click that didn't land.
 */
describe('MovieDetail — the rating picker', () => {
  it('saves the segment that was clicked to this movie’s rating route, in stored units', async () => {
    serveMovieAndSaves({ rating: 8 });

    renderDetail('m1');
    await findTitle('Northwind');
    fireEvent.click(starSegment(10));

    await waitFor(() =>
      expect(writes()).toContainEqual({
        url: '/api/movies/m1/rating',
        body: { value: 10 },
      })
    );
  });

  it('saves a half-star as the half-star unit it is', async () => {
    // The scale the picker can now reach and the column has always held: the
    // fourth star's left half is 70 percent on screen and a stored 7.
    serveMovieAndSaves({ rating: 8 });

    renderDetail('m1');
    await findTitle('Northwind');
    fireEvent.click(starSegment(7));

    expect(screen.getByText('7.0 / 10')).toBeDefined();
    await waitFor(() =>
      expect(writes()).toContainEqual({
        url: '/api/movies/m1/rating',
        body: { value: 7 },
      })
    );
  });

  /**
   * The clear, end to end. Clicking the segment that already holds the rating
   * has to reach the route as `{ value: null }` and not as a zero — "I haven't
   * scored this" and "I scored this nothing" are the two facts the whole
   * feature exists to keep apart, and this is the one path that can confuse
   * them.
   */
  it('clears a rating to null rather than to zero when its own segment is clicked', async () => {
    serveMovieAndSaves({ rating: 8 });

    renderDetail('m1');
    await findTitle('Northwind');
    fireEvent.click(starSegment(8));

    // A cleared rating now reads as an absence by *saying so*: the stars stay
    // where they are, empty and still clickable, and the label reads
    // `Not rated`. What must never appear is a zero — that would be the
    // household claiming it scored the film nothing.
    expect(screen.queryByText('0.0 / 10')).toBeNull();
    expect(screen.getByText(/not rated/i)).toBeDefined();
    expect(starButtons()).toHaveLength(10);
    await waitFor(() =>
      expect(writes()).toContainEqual({
        url: '/api/movies/m1/rating',
        body: { value: null },
      })
    );
  });

  it('shows the new rating at once, and keeps it once the save lands', async () => {
    serveMovieAndSaves({ rating: 8 });

    renderDetail();
    await findTitle('Northwind');
    expect(screen.getByText('8.0 / 10')).toBeDefined();

    fireEvent.click(starSegment(4));

    expect(screen.getByText('4.0 / 10')).toBeDefined();
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(screen.getByText('4.0 / 10')).toBeDefined();
  });

  it('puts the previous rating back when the save is refused', async () => {
    serveMovieAndFailSaves({ rating: 8 });

    renderDetail();
    await findTitle('Northwind');
    fireEvent.click(starSegment(2));
    expect(screen.getByText('2.0 / 10')).toBeDefined();

    await waitFor(() => expect(screen.getByText('8.0 / 10')).toBeDefined());
    // A failed save costs the rating and nothing else — no error screen, and
    // the movie is still on it.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Northwind' })
    ).toBeDefined();
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });

  it('scores a movie nobody had rated, from the stars that were empty', async () => {
    // The whole point of the retraction, end to end: the first rating a movie
    // ever gets is set from a control that only exists because unrated stopped
    // meaning "no control". Percent on screen, stored units on the wire.
    serveMovieAndSaves({ rating: null });

    renderDetail('m1');
    await findTitle('Northwind');
    expect(screen.getByText(/not rated/i)).toBeDefined();

    fireEvent.click(starSegment(9));

    expect(screen.getByText('9.0 / 10')).toBeDefined();
    await waitFor(() =>
      expect(writes()).toContainEqual({
        url: '/api/movies/m1/rating',
        body: { value: 9 },
      })
    );
  });

  it('puts an unrated movie back to Not rated when the save is refused', async () => {
    // The revert case the retraction newly makes reachable from this page: what
    // the click cost was an absence, and an absence is what has to come back —
    // not the zero a naive revert would leave behind.
    serveMovieAndFailSaves({ rating: null });

    renderDetail();
    await findTitle('Northwind');
    fireEvent.click(starSegment(4));
    expect(screen.getByText('4.0 / 10')).toBeDefined();

    await waitFor(() => expect(screen.getByText(/not rated/i)).toBeDefined());
    expect(screen.queryByText('0.0 / 10')).toBeNull();
    expect(starButtons()).toHaveLength(10);
  });

  it('is reachable without a mouse on an unrated movie too', async () => {
    serveMovieAndSaves({ rating: null });

    renderDetail();
    await findTitle('Northwind');

    const half = starSegment(5);
    act(() => half.focus());

    expect(document.activeElement).toBe(half);
  });

  it('is reachable without a mouse — the stars take focus', async () => {
    serveMovieAndSaves({ rating: 8 });

    renderDetail();
    await findTitle('Northwind');

    // Unlike the watched/favorite circles below, landing on a star segment
    // sets the picker's Rating preview, so the focus needs flushing.
    const half = starSegment(5);
    act(() => half.focus());

    expect(document.activeElement).toBe(half);
  });
});

describe('MovieDetail — the edit menu', () => {
  /** The ⋯ trigger in the page's fixed top-right slot. */
  function moreButton() {
    return screen.getByRole('button', { name: /more options/i });
  }

  /** Opens the menu the way a keyboard user does — focus the trigger, act. */
  function openMenu() {
    const more = moreButton();
    more.focus();
    fireEvent.click(more);
    return more;
  }

  it('stays shut until the ⋯ trigger is used, and says so', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');

    const more = moreButton();
    expect(more.getAttribute('aria-haspopup')).toBeTruthy();
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(
      screen.queryByRole('menuitem', { name: /edit details/i })
    ).toBeNull();
  });

  it('opens on the trigger and reports itself open', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');
    const more = openMenu();

    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen.getByRole('menuitem', { name: /edit details/i })
    ).toBeDefined();
  });

  // 14 — Export (issue #137): the export is the maintainer's, behind the gear
  // — not on the page and not in its menu.
  it('offers no export control, on the page or in the menu', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');
    expect(screen.queryByText(/export/i)).toBeNull();
    openMenu();

    expect(screen.queryByRole('menuitem', { name: /export/i })).toBeNull();
    expect(screen.queryByText(/export/i)).toBeNull();
  });

  it('holds Edit details and, after it, Delete movie', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');
    openMenu();

    expect(
      screen.getByRole('menuitem', { name: /edit details/i })
    ).toBeDefined();
    expect(
      screen.getByRole('menuitem', { name: 'Delete movie' })
    ).toBeDefined();
  });

  it('sends Edit details to the add screen carrying this movie', async () => {
    serveMovie();

    renderDetail('m1');
    await findTitle('Northwind');
    openMenu();

    fireEvent.click(screen.getByRole('menuitem', { name: /edit details/i }));

    expect(pathname()).toBe('/add');
    expect(search()).toBe('?movie=m1');
  });

  it('closes on Escape and gives focus back to the trigger', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');
    const more = openMenu();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(
      screen.queryByRole('menuitem', { name: /edit details/i })
    ).toBeNull();
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(more);
  });

  it('closes on a pointerdown outside it and gives focus back to the trigger', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');
    const more = openMenu();

    fireEvent.pointerDown(document.body);

    expect(
      screen.queryByRole('menuitem', { name: /edit details/i })
    ).toBeNull();
    expect(document.activeElement).toBe(more);
  });

  it('closes when the trigger is used a second time', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');
    const more = openMenu();

    fireEvent.click(more);

    expect(
      screen.queryByRole('menuitem', { name: /edit details/i })
    ).toBeNull();
    expect(more.getAttribute('aria-expanded')).toBe('false');
  });

  it('is reachable without a mouse — the trigger and its item both take focus', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');
    const more = openMenu();
    expect(more.getAttribute('aria-expanded')).toBe('true');

    // The menu pattern puts focus straight onto a row as the panel opens, so
    // the item is reached without a Tab and Escape hands focus back to the ⋯.
    const edit = screen.getByRole('menuitem', { name: /edit details/i });
    expect(document.activeElement).toBe(edit);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(document.activeElement).toBe(more);
  });

  it('leaves Play reachable without a mouse too', async () => {
    serveMovie();

    renderDetail();
    await findTitle('Northwind');

    const play = screen.getByRole('button', { name: 'Play' });
    play.focus();

    expect(document.activeElement).toBe(play);
  });
});

/**
 * The page's part in a Delete is small and exact: it hands the menu the title,
 * so the dialog names the movie on the page. Everything else — the row, the
 * dialog, the request, the Back rule — is tested where it lives. The last test
 * is the one thing only this screen can show: what is on it once the movie is
 * gone and the maintainer steps forward onto its page again.
 */
describe('MovieDetail — deleting the movie', () => {
  function moreButton() {
    return screen.getByRole('button', { name: /more options/i });
  }

  function openMenu() {
    const more = moreButton();
    more.focus();
    fireEvent.click(more);
    return more;
  }

  /** The ⋯ menu's danger row, then the dialog it opens. */
  async function openDeleteDialog() {
    await findTitle('Northwind');
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete movie' }));
    return screen.getByRole('dialog');
  }

  /**
   * Serve the movie until the delete lands, then answer its detail route with
   * the 404 the server sends for a movie it no longer has.
   */
  function serveMovieUntilDeleted() {
    let deleted = false;
    fetchMock.mockImplementation((input, init) => {
      const url = String(input);
      if ((init?.method ?? 'GET').toUpperCase() === 'DELETE') {
        deleted = true;
        return Promise.resolve(noContentResponse());
      }
      if (url.includes('/api/movies/')) {
        return Promise.resolve(
          deleted
            ? notFoundResponse('Unknown movie: m1')
            : okResponse(makeNorthwind())
        );
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    });
  }

  it('opens a dialog that names the movie on the page', async () => {
    serveMovie();
    renderDetail();

    const dialog = await openDeleteDialog();

    expect(
      screen.getByRole('dialog', { name: 'Delete “Northwind”?' })
    ).toBeTruthy();
    expect(
      within(dialog).getByRole('button', { name: 'Delete movie' })
    ).toBeTruthy();
  });

  it('names the movie that is actually on the page, not a specimen', async () => {
    serveMovie({ title: 'The Quiet Harbor' });
    renderDetail();
    await findTitle('The Quiet Harbor');
    openMenu();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete movie' }));

    expect(
      screen.getByRole('dialog', { name: 'Delete “The Quiet Harbor”?' })
    ).toBeTruthy();
  });

  it('shows the not-found copy when stepping forward onto the deleted page', async () => {
    serveMovieUntilDeleted();
    renderDetail('m1', ['/', '/movie/m1']);
    const dialog = await openDeleteDialog();

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Delete movie' })
    );
    await waitFor(() => expect(pathname()).toBe('/'));
    expect(screen.getByRole('heading', { name: 'Your library' })).toBeTruthy();

    // The deleted movie's entry is still in the forward stack. Stepping onto
    // it lands on the detail page's own `not-found` state — written for
    // precisely this — rather than a Retry that could never work.
    fireEvent.click(screen.getByRole('button', { name: 'Forward' }));

    expect(pathname()).toBe('/movie/m1');
    expect(await screen.findByText('That movie isn’t here')).toBeTruthy();
    expect(screen.getByRole('link', { name: /back to library/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });
});

/**
 * Four states, and the distinction is carried by the affordance rather than the
 * copy: Retry on a movie that no longer exists is a button that can never work.
 */
describe('MovieDetail — the load states', () => {
  it('fills the page in while the movie loads rather than flashing empty', () => {
    fetchMock.mockReturnValueOnce(new Promise<Response>(() => undefined));

    renderDetail();

    expect(screen.getByRole('status', { name: /loading/i })).toBeDefined();
    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(0);
  });

  it('offers a way back to the library, and no Retry, for a movie that no longer exists', async () => {
    fetchMock.mockResolvedValue(notFoundResponse());

    renderDetail('gone');

    const back = await screen.findByRole('link', { name: /back to library/i });
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();

    fireEvent.click(back);

    expect(pathname()).toBe('/');
  });

  it('offers a Retry, and no dead 404 link, when the movie fails to load', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    renderDetail();

    expect(await screen.findByRole('button', { name: /retry/i })).toBeDefined();
    expect(screen.queryByRole('link', { name: /back to library/i })).toBeNull();
  });

  it('renders the movie when a retry succeeds', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));

    renderDetail();

    const retry = await screen.findByRole('button', { name: /retry/i });
    serveMovie();
    fireEvent.click(retry);

    expect(await findTitle('Northwind')).toBeDefined();
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });
});

/**
 * 34 — Backdrop veil (issue #289): the page draws the shared **Detail
 * backdrop** — its backdrop under the **Backdrop veil** and the theme's
 * `accentSoft` — and exactly one, the glossary's invariant. The art's geometry
 * is the molecule's suite's to prove, not this one's.
 */
describe('MovieDetail — the Detail backdrop', () => {
  // The backdrop is drawn once decoded, which the stub lets each test do.
  // `warmArt` keeps what it warmed, or is warming, for the life of the page,
  // so each test names a backdrop of its own.
  const images = stubImage();

  it('draws its backdrop under the Backdrop veil’s accent wash', async () => {
    serveMovie({ backdropPath: 'veil/backdrop.jpg' });

    const { container } = renderDetail();
    await findTitle('Northwind');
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
    serveMovie({ backdropPath: 'onlyone/backdrop.jpg' });

    const { container } = renderDetail();
    await findTitle('Northwind');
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
 * 26 — TMDB ratings (issue #371), end to end: the page reads the household's
 * _Fill in ratings from TMDB_ and, while it is on, an unrated film's picker
 * shows TMDB's rating as its placeholder. A click sets the household's Rating;
 * clearing that Rating brings the placeholder back.
 */
describe('MovieDetail — TMDB’s rating as the picker’s placeholder', () => {
  function tree(tmdbRatings: boolean | null) {
    const preference = makeDisplayPreferenceApi({ tmdbRatings });
    return (
      <DisplayPreferenceContext.Provider value={preference}>
        <MemoryRouter initialEntries={['/movie/m1']}>
          <ThemeProvider theme={theme}>
            <SnackbarProvider>
              <Routes>
                <Route path="/movie/:id" element={<MovieDetail />} />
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

  /** How many times the page asked for its film. */
  const movieReads = () =>
    fetchMock.mock.calls.filter(([input]) =>
      String(input).includes('/api/movies/')
    ).length;

  /** Everything the picker reads beside its stars. */
  const ratingLabel = () =>
    screen.getByRole('group', { name: 'Your rating' }).parentElement
      ?.textContent ?? '';

  it('reads TMDB’s rating, tagged, on an unrated film while on', async () => {
    serveMovie({ rating: null, tmdbScore: 7.4 });

    renderWithPreference(true);
    await findTitle('Northwind');

    expect(ratingLabel()).toContain('7.4 / 10');
    expect(screen.getByText('TMDB')).toBeDefined();
    expect(screen.queryByText(/not rated/i)).toBeNull();
  });

  it('reads Not rated while the preference is off', async () => {
    serveMovie({ rating: null, tmdbScore: 7.4 });

    renderWithPreference(false);
    await findTitle('Northwind');

    expect(screen.getByText(/not rated/i)).toBeDefined();
    expect(screen.queryByText('TMDB')).toBeNull();
  });

  it('reads Not rated when no score is held', async () => {
    serveMovie({ rating: null, tmdbScore: null });

    renderWithPreference(true);
    await findTitle('Northwind');

    expect(screen.getByText(/not rated/i)).toBeDefined();
    expect(screen.queryByText('TMDB')).toBeNull();
  });

  it('saves the placeholder’s own segment as the household’s Rating', async () => {
    serveMovieAndSaves({ rating: null, tmdbScore: 7.4 });

    renderWithPreference(true);
    await findTitle('Northwind');
    fireEvent.click(starSegment(7));

    await waitFor(() =>
      expect(writes()).toContainEqual({
        url: '/api/movies/m1/rating',
        body: { value: 7 },
      })
    );
    expect(screen.queryByText('TMDB')).toBeNull();
  });

  it('follows a flip under a loaded film, without reading it again', async () => {
    serveMovie({ rating: null, tmdbScore: 7.4 });

    const { rerender } = renderWithPreference(true);
    await findTitle('Northwind');
    expect(ratingLabel()).toContain('7.4 / 10');

    rerender(tree(false));

    expect(screen.getByText(/not rated/i)).toBeDefined();
    expect(screen.queryByText('TMDB')).toBeNull();

    rerender(tree(true));

    expect(ratingLabel()).toContain('7.4 / 10');
    expect(screen.getByText('TMDB')).toBeDefined();
    expect(movieReads()).toBe(1);
  });

  it('draws the placeholder when the preference lands after the film', async () => {
    serveMovie({ rating: null, tmdbScore: 7.4 });

    const { rerender } = renderWithPreference(null);
    await findTitle('Northwind');
    expect(screen.getByText(/not rated/i)).toBeDefined();

    rerender(tree(true));

    expect(ratingLabel()).toContain('7.4 / 10');
    expect(screen.getByText('TMDB')).toBeDefined();
    expect(movieReads()).toBe(1);
  });

  it('brings the placeholder back when the Rating is cleared', async () => {
    serveMovieAndSaves({ rating: 8, tmdbScore: 7.4 });

    renderWithPreference(true);
    await findTitle('Northwind');
    expect(screen.queryByText('TMDB')).toBeNull();

    fireEvent.click(starSegment(8));

    expect(ratingLabel()).toContain('7.4 / 10');
    expect(screen.getByText('TMDB')).toBeDefined();
    await waitFor(() =>
      expect(writes()).toContainEqual({
        url: '/api/movies/m1/rating',
        body: { value: null },
      })
    );
  });
});

/**
 * 47 — Manage library, issue #413, on the page: the Delete dialog reads
 * the film's **Linked files** off the record the page already holds (since
 * log 51 Q6 answered by the detail read, now as `deleteFacts`), and a failed
 * delete leaves the page on the film, the dialog's confirm live again.
 */
describe('MovieDetail — deleting a linked film', () => {
  const KEPT = 'Its video file(s), in your library folder';

  async function openDeleteDialog(title = 'Northwind') {
    await findTitle(title);
    fireEvent.click(screen.getByRole('button', { name: /more options/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete movie' }));
    return screen.getByRole('dialog');
  }

  it('lists a linked film’s files from the read’s deleteFacts', async () => {
    serveMovie({
      videoFolderId: 'lf1',
      videoPath: 'Northwind/northwind.mkv',
      deleteFacts: {
        path: 'D:/Films/Northwind',
        linkedFiles: 'videos',
        originalPath: null,
      },
    });
    renderDetail();

    const dialog = await openDeleteDialog();

    expect(within(dialog).getByText(KEPT)).toBeDefined();
  });

  it('stays on the film when the delete fails', async () => {
    fetchMock.mockImplementation((input, init) => {
      if ((init?.method ?? 'GET').toUpperCase() === 'DELETE') {
        return Promise.resolve(serverErrorResponse());
      }
      if (String(input).includes('/api/movies/')) {
        return Promise.resolve(
          okResponse(makeNorthwind({ videoFolderId: 'lf1' }))
        );
      }
      return Promise.reject(new Error(`Unexpected request: ${String(input)}`));
    });
    renderDetail('m1', ['/', '/movie/m1']);
    const dialog = await openDeleteDialog();

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Delete movie' })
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
            name: 'Delete movie',
          }) as HTMLButtonElement
        ).disabled
      ).toBe(false)
    );
    expect(pathname()).toBe('/movie/m1');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Northwind' })
    ).toBeTruthy();
  });
});

/**
 * Library audit (issue #464): a poster frame whose poster names a file that no
 * longer exists used to draw a bare gradient. A poster that fails to load now
 * falls back to the same captioned **Default poster** a poster-less film's
 * frame draws: its tag, its title and the **Wordmark**.
 */
describe('MovieDetail: a poster that fails to load', () => {
  const MISSING_POSTER = '/api/images/northwind/poster.jpg';

  /** Fails the frame's poster the way the browser does when the file is gone. */
  function failPoster() {
    const img = document.querySelector(`img[src="${MISSING_POSTER}"]`);
    if (img === null) {
      throw new Error('the poster frame loads no <img> of its poster to fail');
    }
    fireEvent.error(img);
  }

  it('captions the frame and draws the Wordmark once its poster fails', async () => {
    serveMovie({ posterPath: 'northwind/poster.jpg', backdropPath: null });

    renderDetail();
    await findTitle('Northwind');
    failPoster();

    expect(screen.getByText('Drama · 1994')).toBeDefined();
    // Once as the page heading, once as the poster's caption.
    expect(screen.getAllByText('Northwind')).toHaveLength(2);
    expect(screen.getAllByText('Flix')).toHaveLength(1);
  });

  it('paints the gradient, not the missing file, in the frame', async () => {
    serveMovie({ posterPath: 'northwind/poster.jpg', backdropPath: null });

    renderDetail();
    await findTitle('Northwind');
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
describe('MovieDetail: the poster frame is never lazy', () => {
  it('asks for its poster at once, with no loading or decoding attribute', async () => {
    serveMovie({ posterPath: 'northwind/poster.jpg', backdropPath: null });

    renderDetail();
    await findTitle('Northwind');

    const img = document.querySelector(
      'img[src="/api/images/northwind/poster.jpg"]'
    );
    if (img === null) throw new Error('the poster frame draws no <img>');
    expect(img.hasAttribute('loading')).toBe(false);
    expect(img.hasAttribute('decoding')).toBe(false);
  });
});
