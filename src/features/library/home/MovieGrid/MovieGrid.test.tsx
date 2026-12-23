import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { MovieGrid } from './MovieGrid';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import type { Movie, MovieGridPayload } from '@/types';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';

/**
 * 63, Row view, Phase 3 (issue #610): Movies under **All**.
 *
 * `MovieGrid` is `SeriesGrid`'s shape in films over `GET /api/movies`: the
 * Continue row, the **Favorites row** read off the grid through
 * `shelvedFavorites` (at most 15, the grid's order), _All movies_, the count
 * line `N movies` / `1 movie`, and the **Library grid**. A card opens the
 * film's page; a heart in the grid reaches the shelf.
 */

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

/** Serve one grid payload for `/api/movies`; echo every write. */
function serve(payload: MovieGridPayload) {
  fetchMock.mockImplementation((input, init) => {
    const url = String(input);
    if ((init?.method ?? 'GET').toUpperCase() !== 'GET') {
      const body = JSON.parse(String(init?.body)) as { value: unknown };
      return Promise.resolve(okResponse({ value: body.value }));
    }
    if (url.includes('/api/movies')) {
      return Promise.resolve(okResponse(payload));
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
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderGrid(url = '/') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <MovieGrid />
        </SnackbarProvider>
      </ThemeProvider>
      <LocationProbe />
    </MemoryRouter>
  );
}

const heading = () =>
  screen.findByRole('heading', { name: 'All movies', level: 2 });

const favoritesRegion = () =>
  screen.findByRole('region', { name: 'Favorites' });

const twoFilms: Movie[] = [
  makeMovie({ id: 'm1', title: 'Die Hard' }),
  makeMovie({ id: 'm2', title: 'Amelie' }),
];

describe('MovieGrid: the sections', () => {
  it('asks GET /api/movies for the query the URL carries, not /api/home', async () => {
    serve({ movies: twoFilms, continueWatching: [] });

    renderGrid('/?q=die&sort=a-z');
    await heading();

    const requested = fetchMock.mock.calls.map(([input]) => String(input));
    const grid = requested.find((url) => url.includes('/api/movies'));
    expect(grid).toBeDefined();
    expect(grid).toContain('q=die');
    expect(grid).toContain('sort=a-z');
    expect(requested.some((url) => url.includes('/api/home'))).toBe(false);
  });

  it('draws Continue Watching, Favorites, All movies and the count line, in that order', async () => {
    serve({
      movies: [
        makeMovie({ id: 'm1', title: 'Die Hard', isFavorite: true }),
        makeMovie({ id: 'm2', title: 'Amelie' }),
      ],
      continueWatching: [
        makeMovie({
          id: 'm2',
          title: 'Amelie',
          resumePositionSeconds: 600,
          status: 'in-progress',
        }),
      ],
    });

    renderGrid();

    const continueRow = await screen.findByRole('region', {
      name: 'Continue Watching',
    });
    const shelf = await favoritesRegion();
    const all = await heading();
    const count = screen.getByText('2 movies');
    expect(comesBefore(continueRow, shelf)).toBe(true);
    expect(comesBefore(shelf, all)).toBe(true);
    expect(comesBefore(all, count)).toBe(true);
    expect(screen.getAllByRole('button', { name: 'Amelie' }).length).toBe(2);
  });

  it('reads the count line in the plural', async () => {
    serve({ movies: twoFilms, continueWatching: [] });

    renderGrid();

    expect(await screen.findByText('2 movies')).toBeDefined();
  });

  it('reads one film in the singular', async () => {
    serve({ movies: [twoFilms[0]], continueWatching: [] });

    renderGrid();

    expect(await screen.findByText('1 movie')).toBeDefined();
  });
});

describe('MovieGrid: the Favorites row', () => {
  it('holds the grid’s hearted films in the grid’s order, and no other', async () => {
    serve({
      movies: [
        makeMovie({ id: 'm1', title: 'Zodiac', isFavorite: true }),
        makeMovie({ id: 'm2', title: 'Amelie' }),
        makeMovie({ id: 'm3', title: 'Brazil', isFavorite: true }),
      ],
      continueWatching: [],
    });

    renderGrid();

    const shelf = await favoritesRegion();
    const titles = within(shelf)
      .getAllByRole('button', { name: /^(Zodiac|Amelie|Brazil)$/ })
      .map((card) => card.getAttribute('aria-label') ?? card.textContent);
    expect(titles).toEqual(['Zodiac', 'Brazil']);
  });

  it('caps the shelf at 15, the first of the grid', async () => {
    const movies = Array.from({ length: 17 }, (_, i) =>
      makeMovie({ id: `m${i}`, title: `Film ${i}`, isFavorite: true })
    );
    serve({ movies, continueWatching: [] });

    renderGrid();

    const shelf = await favoritesRegion();
    expect(
      within(shelf).getAllByRole('button', { name: /^Film \d+$/ })
    ).toHaveLength(15);
    expect(within(shelf).getByRole('button', { name: 'Film 0' })).toBeDefined();
    expect(within(shelf).queryByRole('button', { name: 'Film 15' })).toBeNull();
  });

  it('puts a film on the shelf the moment its heart is pressed in the grid', async () => {
    serve({ movies: twoFilms, continueWatching: [] });

    renderGrid();
    await heading();
    expect(screen.queryByRole('region', { name: 'Favorites' })).toBeNull();
    fireEvent.click(
      within(await screen.findByRole('button', { name: 'Amelie' })).getByRole(
        'button',
        { name: 'Favorite' }
      )
    );

    const shelf = await favoritesRegion();
    expect(within(shelf).getByRole('button', { name: 'Amelie' })).toBeDefined();
  });
});

describe('MovieGrid: opening a film', () => {
  it('opens the film’s page when its grid card is pressed', async () => {
    serve({ movies: twoFilms, continueWatching: [] });

    renderGrid();
    fireEvent.click(await screen.findByRole('button', { name: 'Amelie' }));

    expect(pathname()).toBe('/movie/m2');
  });
});

/**
 * 63, Row view, Phase 6 (issue #613): Q16's faces under **All**. A skeleton
 * grid while the first load is out, the empty library's own words, today's
 * no-results copy for a search or a filter, and a failure with a Retry that
 * reloads the grid on screen.
 */
describe('MovieGrid: the faces', () => {
  it('draws a skeleton grid, and no section, while the library is loading', () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined));

    renderGrid();

    const skeleton = screen.getByRole('status', { name: /loading/i });
    expect(skeleton.children.length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'All movies' })).toBeNull();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('replaces the skeleton with the grid once the payload lands', async () => {
    serve({ movies: twoFilms, continueWatching: [] });

    renderGrid();
    await heading();

    expect(screen.queryByRole('status', { name: /loading/i })).toBeNull();
  });

  it('words an empty library as one, with no grid', async () => {
    serve({ movies: [], continueWatching: [] });

    renderGrid();

    expect(await screen.findByText('Your library is empty')).toBeDefined();
    expect(
      screen.getByText('Add a movie to start filling your shelves.')
    ).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'All movies' })).toBeNull();
    expect(screen.queryByText('0 movies')).toBeNull();
  });

  it('names the search that matched nothing', async () => {
    serve({ movies: [], continueWatching: [] });

    renderGrid('/?q=zzz');

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(
      screen.getByText(
        'No movies match “zzz”. Try a different search or genre.'
      )
    ).toBeDefined();
  });

  it('words a filter that matched nothing as today', async () => {
    serve({ movies: [], continueWatching: [] });

    renderGrid('/?rating=8-10');

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(
      screen.getByText(
        'No movies match these filters. Try a different genre or rating.'
      )
    ).toBeDefined();
  });

  it('shows the failure with a Retry when the read is refused', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    renderGrid();

    expect(await screen.findByText('Couldn’t load your library')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeDefined();
  });

  it('reloads the grid on screen when Retry is pressed', async () => {
    fetchMock.mockResolvedValueOnce(serverErrorResponse());
    renderGrid();
    const retry = await screen.findByRole('button', { name: 'Retry' });
    serve({ movies: twoFilms, continueWatching: [] });

    fireEvent.click(retry);

    expect(await heading()).toBeDefined();
    expect(screen.getByRole('button', { name: 'Amelie' })).toBeDefined();
    expect(screen.queryByText('Couldn’t load your library')).toBeNull();
  });
});

/**
 * 87, Continue edit, Phase 4 (issue #818): a removal under **All** goes to the
 * film's own route. What a removal does past that is `useContinueRemoval`'s.
 */
describe('MovieGrid: removing a film from Continue Watching', () => {
  const started = (id: string, title: string) =>
    makeMovie({
      id,
      title,
      resumePositionSeconds: 600,
      status: 'in-progress',
    });
  const FILMS = [started('m1', 'Die Hard'), started('m2', 'Amelie')];

  /** A server that remembers `m1`'s stamp; answers what was written to it. */
  function serveRemembering() {
    const writes: { url: string; body: unknown }[] = [];
    let removed = false;
    fetchMock.mockImplementation((input, init) => {
      const url = String(input);
      if ((init?.method ?? 'GET').toUpperCase() !== 'GET') {
        const body = JSON.parse(String(init?.body)) as { value: boolean };
        writes.push({ url, body });
        removed = body.value;
        return Promise.resolve(okResponse(body));
      }
      return Promise.resolve(
        okResponse({
          movies: FILMS,
          continueWatching: removed ? [FILMS[1]] : FILMS,
        })
      );
    });
    return writes;
  }

  const continueRow = () =>
    within(screen.getByRole('region', { name: 'Continue Watching' }));

  /** Enter the Continue edit and press _Remove_ on one card. */
  async function remove(title: string) {
    fireEvent.click(
      await screen.findByRole('button', { name: 'Edit Continue Watching' })
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: `Remove “${title}” from Continue Watching`,
      })
    );
  }

  it('saves it to the film’s route and reads the grid again, the film still in it', async () => {
    const writes = serveRemembering();
    renderGrid();

    await remove('Die Hard');
    expect(continueRow().queryByText('Die Hard')).toBeNull();
    expect(continueRow().getByText('Amelie')).toBeDefined();

    expect(
      await screen.findByText('Removed “Die Hard” from Continue Watching.')
    ).toBeDefined();
    expect(writes).toEqual([
      { url: '/api/movies/m1/continue-removed', body: { value: true } },
    ]);
    // The first read, the save, the read after it.
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(String(fetchMock.mock.calls[2][0])).toContain('/api/movies');
    expect(continueRow().queryByText('Die Hard')).toBeNull();
    expect(screen.getByRole('button', { name: 'Die Hard' })).toBeDefined();
  });

  it('puts it back through the same route on Undo', async () => {
    const writes = serveRemembering();
    renderGrid();

    await remove('Die Hard');
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    expect(await continueRow().findByText('Die Hard')).toBeDefined();
    expect(writes[1]).toEqual({
      url: '/api/movies/m1/continue-removed',
      body: { value: false },
    });
  });
});
