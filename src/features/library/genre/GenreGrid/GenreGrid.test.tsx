import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

import { GenreGrid } from './GenreGrid';
import { GenreTitlesProvider } from '../GenreTitles/GenreTitles';
import { theme } from '@/styles/theme';
import type { GenrePayload } from '@/types';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';

/**
 * Eighteen movies in one genre — more than the fifteen a home row caps at, so
 * "the grid shows what the row could not" is what the count proves.
 */
const ACTION: GenrePayload = {
  genre: 'Action',
  total: 18,
  movies: Array.from({ length: 18 }, (_, index) =>
    makeMovie({ id: `a${index}`, title: `Action ${index}` })
  ),
};

/** Three named movies, for the tests that click one of them. */
const NAMED: GenrePayload = {
  genre: 'Action',
  total: 3,
  movies: [
    makeMovie({ id: 'a1', title: 'Northwind' }),
    makeMovie({ id: 'a2', title: 'Ironclad' }),
    makeMovie({ id: 'a b/c', title: 'Deep Harbour' }),
  ],
};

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

function serve(body: GenrePayload) {
  fetchMock.mockResolvedValue(okResponse(body));
}

/**
 * Drives the URL the way the header's controls do — the grid's provider reads
 * the settled query from the router, so narrowing the genre means changing the
 * address rather than calling anything on the grid.
 */
let goTo: (url: string) => void = () => undefined;

function Navigator() {
  const navigate = useNavigate();
  goTo = (url) => navigate(url, { replace: true });
  return null;
}

/**
 * The grid under the provider it reads, on the real `/genre/:name` route — the
 * body half of the split, mounted the way the page mounts it.
 */
function renderGrid(url = '/genre/Action') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ThemeProvider theme={theme}>
        <Routes>
          <Route
            path="/genre/:name"
            element={
              <GenreTitlesProvider>
                <GenreGrid />
              </GenreTitlesProvider>
            }
          />
          <Route path="/movie/:id" element={<p>the movie detail page</p>} />
        </Routes>
      </ThemeProvider>
      <LocationProbe />
      <Navigator />
    </MemoryRouter>
  );
}

/**
 * Every poster card on screen — the buttons the cards take for their own tiles,
 * with the favorite hearts inside them filtered back out.
 */
function cards() {
  return screen
    .queryAllByRole('button')
    .filter((button) => button.getAttribute('aria-label') !== 'Favorite');
}

describe('GenreGrid — the movies that came back', () => {
  it('renders one card per movie, uncapped', async () => {
    serve(ACTION);

    renderGrid();

    await screen.findByRole('button', { name: 'Action 0' });
    expect(cards()).toHaveLength(18);
    expect(screen.getByRole('button', { name: 'Action 17' })).toBeDefined();
  });

  it('renders the movies in the order the payload gave them', async () => {
    serve(NAMED);

    renderGrid();

    await screen.findByRole('button', { name: 'Northwind' });
    expect(cards().map((card) => card.getAttribute('aria-label'))).toEqual([
      'Northwind',
      'Ironclad',
      'Deep Harbour',
    ]);
  });

  it('shows no skeleton once the movies are on screen', async () => {
    serve(ACTION);

    renderGrid();

    await screen.findByRole('button', { name: 'Action 0' });
    expect(screen.queryByRole('status', { name: /loading/i })).toBeNull();
  });
});

describe('GenreGrid — the first load', () => {
  it('shows a twelve-card skeleton while the genre is still loading', () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined));

    renderGrid();

    const skeleton = screen.getByRole('status', { name: /loading/i });
    // Twelve placeholder tiles — enough to fill the fold before the real ones
    // land, each a direct child of the region that announces the load.
    expect(skeleton.children).toHaveLength(12);
  });

  it('shows no cards while the skeleton is up', () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined));

    renderGrid();

    expect(cards()).toHaveLength(0);
  });

  it('replaces the skeleton with the grid when the payload lands', async () => {
    serve(NAMED);

    renderGrid();

    expect(screen.getByRole('status', { name: /loading/i })).toBeDefined();

    await waitFor(() =>
      expect(screen.queryByRole('status', { name: /loading/i })).toBeNull()
    );
    expect(cards()).toHaveLength(3);
  });
});

describe('GenreGrid — opening a movie', () => {
  it('navigates to the detail page of the card that was clicked', async () => {
    serve(NAMED);

    renderGrid();

    fireEvent.click(await screen.findByRole('button', { name: 'Ironclad' }));

    expect(pathname()).toBe('/movie/a2');
    expect(screen.getByText('the movie detail page')).toBeDefined();
  });

  it('encodes an id that would otherwise break the path', async () => {
    serve(NAMED);

    renderGrid();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Deep Harbour' })
    );

    expect(pathname()).toBe('/movie/a%20b%2Fc');
    expect(screen.getByText('the movie detail page')).toBeDefined();
  });
});

/** A genre the library holds nothing under — what a stale bookmark opens. */
const EMPTY: GenrePayload = { genre: 'Action', total: 0, movies: [] };

/** A genre with 214 movies and a search that found none of them. */
const MISSED: GenrePayload = { genre: 'Action', total: 214, movies: [] };

/** Two movies, one already a favorite, for the tests that press a heart. */
const HEARTS: GenrePayload = {
  genre: 'Action',
  total: 2,
  movies: [
    makeMovie({ id: 'a1', title: 'Northwind', isFavorite: false }),
    makeMovie({ id: 'a2', title: 'Ironclad', isFavorite: true }),
  ],
};

/** Every genre request the grid's provider has issued, as its URL. */
function genreRequests(): string[] {
  return fetchMock.mock.calls
    .map(([input]) => String(input))
    .filter((url) => url.includes('/api/genre/'));
}

/** The heart on one card — the button the card takes for its favorite flag. */
function heartOn(title: string) {
  return within(screen.getByRole('button', { name: title })).getByRole(
    'button',
    { name: /favorite/i }
  );
}

/** Whether that card's heart reads as filled — the card's public "is a favorite". */
function isFilled(title: string) {
  return heartOn(title).getAttribute('aria-pressed');
}

/** The id of every movie the screen has attempted to save, in order. */
function favoriteSaves(): string[] {
  return fetchMock.mock.calls
    .map(([input]) => /\/api\/movies\/(.+)\/favorite/.exec(String(input)))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => decodeURIComponent(match[1]));
}

describe('GenreGrid — a load that failed', () => {
  it('says the genre could not be loaded, rather than showing an empty shelf', async () => {
    // A failure must read as a failure: an empty grid here would claim the
    // genre holds nothing, which is a different and wrong thing to say.
    fetchMock.mockRejectedValue(new Error('network down'));

    renderGrid();

    expect(await screen.findByText(/couldn.t load this genre/i)).toBeDefined();
  });

  it('offers a Retry on that failure', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    renderGrid();

    await screen.findByText(/couldn.t load this genre/i);
    expect(screen.getByRole('button', { name: /retry/i })).toBeDefined();
  });

  it('treats a non-OK response as a failed load', async () => {
    fetchMock.mockResolvedValue(serverErrorResponse());

    renderGrid();

    expect(await screen.findByText(/couldn.t load this genre/i)).toBeDefined();
  });

  it('shows the movies once a Retry succeeds', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));

    renderGrid();
    await screen.findByText(/couldn.t load this genre/i);

    serve(NAMED);
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await screen.findByRole('button', { name: 'Northwind' });
    expect(screen.queryByText(/couldn.t load this genre/i)).toBeNull();
  });

  it('never says the genre is empty when the load failed', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    renderGrid();

    await screen.findByText(/couldn.t load this genre/i);
    expect(screen.queryByText(/there are no movies in/i)).toBeNull();
  });
});

describe('GenreGrid — a genre that holds nothing', () => {
  it('says the shelf is empty, naming the genre', async () => {
    serve(EMPTY);

    renderGrid();

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(screen.getByText('There are no movies in Action.')).toBeDefined();
  });

  it('offers nothing to retry, having nothing to retry', async () => {
    serve(EMPTY);

    renderGrid();

    await screen.findByText('Nothing here');
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });

  it('reads as empty rather than as an error for a genre the library does not hold', async () => {
    // The route answers 200 with an empty payload, so a stale bookmark for an
    // emptied genre is a normal "nothing here".
    serve(EMPTY);

    renderGrid('/genre/Westerns');

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(screen.queryByText(/couldn.t load this genre/i)).toBeNull();
  });

  it('names the genre the URL asked for, not the one the payload echoed', async () => {
    serve(EMPTY);

    renderGrid('/genre/Science%20Fiction');

    expect(
      await screen.findByText('There are no movies in Science Fiction.')
    ).toBeDefined();
  });

  it('keeps its own words when a search is running on an empty genre', async () => {
    // The shelf is empty; the search is not why nothing came back, so quoting
    // the term would blame the wrong thing.
    serve(EMPTY);

    renderGrid('/genre/Action?q=lighthouse');

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(screen.queryByText(/matches/i)).toBeNull();
  });
});

describe('GenreGrid — a search that matched nothing', () => {
  it('says so plainly, and quotes back what was typed', async () => {
    serve(MISSED);

    renderGrid('/genre/Action?q=lighthouse');

    expect(await screen.findByText('No matches')).toBeDefined();
    expect(
      screen.getByText('Nothing in Action matches “lighthouse”.')
    ).toBeDefined();
  });

  it('is worded apart from the empty genre, so the two are never one sentence', async () => {
    serve(MISSED);

    renderGrid('/genre/Action?q=lighthouse');

    await screen.findByText('No matches');
    expect(screen.queryByText('Nothing here')).toBeNull();
    expect(screen.queryByText(/there are no movies in/i)).toBeNull();
  });

  it('offers nothing to retry either — the request worked', async () => {
    serve(MISSED);

    renderGrid('/genre/Action?q=lighthouse');

    await screen.findByText('No matches');
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });

  it('shows the cards, not the miss, when the search did match something', async () => {
    serve(NAMED);

    renderGrid('/genre/Action?q=north');

    await screen.findByRole('button', { name: 'Northwind' });
    expect(screen.queryByText('No matches')).toBeNull();
  });
});

describe('GenreGrid — while a new query is loading', () => {
  it('leaves the cards on screen instead of flashing the skeleton back', async () => {
    serve(NAMED);
    renderGrid('/genre/Action');
    await screen.findByRole('button', { name: 'Northwind' });

    // The refetch is in flight and has not answered yet.
    fetchMock.mockImplementation(() => new Promise<Response>(() => undefined));
    act(() => goTo('/genre/Action?q=north'));

    await waitFor(() => expect(genreRequests()).toHaveLength(2));
    expect(screen.queryByRole('status', { name: /loading/i })).toBeNull();
    expect(screen.getByRole('button', { name: 'Northwind' })).toBeDefined();
  });
});

describe('GenreGrid — the favorite heart', () => {
  it('fills the clicked card’s heart and saves that movie', async () => {
    serve(HEARTS);

    renderGrid();
    await screen.findByRole('button', { name: 'Northwind' });

    expect(isFilled('Northwind')).toBe('false');

    fireEvent.click(heartOn('Northwind'));

    expect(isFilled('Northwind')).toBe('true');
    await waitFor(() => expect(favoriteSaves()).toEqual(['a1']));
  });

  it('empties the heart of a movie that was already a favorite', async () => {
    serve(HEARTS);

    renderGrid();
    await screen.findByRole('button', { name: 'Ironclad' });

    expect(isFilled('Ironclad')).toBe('true');

    fireEvent.click(heartOn('Ironclad'));

    expect(isFilled('Ironclad')).toBe('false');
    await waitFor(() => expect(favoriteSaves()).toEqual(['a2']));
  });

  it('reverts the heart when the save fails', async () => {
    serve(HEARTS);

    renderGrid();
    await screen.findByRole('button', { name: 'Northwind' });

    fetchMock.mockRejectedValue(new Error('network down'));
    fireEvent.click(heartOn('Northwind'));
    expect(isFilled('Northwind')).toBe('true');

    await waitFor(() => expect(isFilled('Northwind')).toBe('false'));
  });

  it('does not open the movie when the heart is pressed', async () => {
    serve(HEARTS);

    renderGrid();
    await screen.findByRole('button', { name: 'Northwind' });

    fireEvent.click(heartOn('Northwind'));

    expect(pathname()).toBe('/genre/Action');
  });
});

// 80, Second genre, Phase 5 (issue #755): the two empty states of a **Genre
// chain**. A pick that leaves nothing reads _No matches_, naming the chain; a
// search over it quotes the term back. The Genre total stays the whole
// Genre's, so it never decides between them.

/** Horror, whole at nine titles, with a chain that keeps none of them. */
const CHAIN_EMPTY: GenrePayload = { genre: 'Horror', total: 9, movies: [] };

/** The series payload as the wire carries it, for the Series tab. */
const SERIES_CHAIN_EMPTY = { genre: 'Horror', total: 4, series: [] };

describe('GenreGrid — a Genre chain that kept nothing', () => {
  it('names the two-step chain no movie is filed as', async () => {
    serve(CHAIN_EMPTY);

    renderGrid('/genre/Horror?second=Comedy');

    expect(await screen.findByText('No matches')).toBeDefined();
    expect(
      screen.getByText('No movies are filed as Horror, then Comedy.')
    ).toBeDefined();
    expect(screen.queryByText('Nothing here')).toBeNull();
  });

  it('names the three-step chain', async () => {
    serve(CHAIN_EMPTY);

    renderGrid('/genre/Horror?second=Comedy&third=Drama');

    expect(
      await screen.findByText(
        'No movies are filed as Horror, then Comedy, then Drama.'
      )
    ).toBeDefined();
  });

  it('says series on the Series tab', async () => {
    fetchMock.mockResolvedValue(okResponse(SERIES_CHAIN_EMPTY));

    renderGrid('/genre/Horror?tab=series&second=Comedy');

    expect(await screen.findByText('No matches')).toBeDefined();
    expect(
      screen.getByText('No series are filed as Horror, then Comedy.')
    ).toBeDefined();
  });

  it('quotes the search back over the chain it ran in', async () => {
    serve(CHAIN_EMPTY);

    renderGrid('/genre/Horror?second=Comedy&q=lighthouse');

    expect(await screen.findByText('No matches')).toBeDefined();
    expect(
      screen.getByText('Nothing in Horror, then Comedy matches “lighthouse”.')
    ).toBeDefined();
  });

  it('quotes the search back over the chain on the Series tab too', async () => {
    fetchMock.mockResolvedValue(okResponse(SERIES_CHAIN_EMPTY));

    renderGrid('/genre/Horror?tab=series&second=Comedy&third=Drama&q=tide');

    expect(
      await screen.findByText(
        'Nothing in Horror, then Comedy, then Drama matches “tide”.'
      )
    ).toBeDefined();
  });
});
