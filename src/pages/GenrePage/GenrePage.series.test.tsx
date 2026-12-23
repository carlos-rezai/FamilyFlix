import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  act,
  render,
  screen,
  waitFor,
  fireEvent,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

import GenrePage from './GenrePage';
import { theme } from '@/styles/theme';
import type { GenreListPayload, GenrePayload, Series } from '@/types';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import {
  LocationProbe,
  pathname,
  search,
} from '@/test-support/LocationProbe/LocationProbe';

/**
 * 63, Row view, Phase 5 (issue #612): the Genre page for series.
 *
 * Under `?tab=series` the page reads the **Library tab** off its URL and loads
 * the series genre reads, `GET /api/series/genre/:name` and
 * `GET /api/series/genre-less`, drawn as the movie page is: Back, the genre's
 * name over `N of M titles`, the search box, the Sort pill and the grid. Its
 * cards open the series page, its `other` mode is headed _Other series_, the
 * **Carried sort** is its Sort, and Back with nothing behind it returns to the
 * Series tab. Without `tab` the page is the movie one it always was.
 */

function makeSeries(overrides: Partial<Series> = {}): Series {
  return {
    id: 's1',
    tmdbId: null,
    title: 'Harbor Days',
    year: 2021,
    endYear: null,
    synopsis: null,
    creator: null,
    cast: [],
    rating: null,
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
    ...overrides,
  };
}

/** The series genre payload as the wire carries it. */
interface SeriesGenreBody {
  genre: string;
  total: number;
  series: Series[];
}

/** Drama as the series read answers it: two of the genre's 5 series. */
const DRAMA: SeriesGenreBody = {
  genre: 'Drama',
  total: 5,
  series: [
    makeSeries({ id: 's1', title: 'Harbor Days' }),
    makeSeries({ id: 's2', title: 'Lighthouse Keepers' }),
  ],
};

/** The genre-less series: two of them, both drawn. */
const OTHER: SeriesGenreBody = {
  genre: '',
  total: 2,
  series: [
    makeSeries({ id: 's3', title: 'Loose Tape' }),
    makeSeries({ id: 's4', title: 'Attic Reel' }),
  ],
};

/** The movie Action genre, for the page without a tab. */
const ACTION: GenrePayload = {
  genre: 'Action',
  total: 214,
  movies: [
    makeMovie({ id: 'a1', title: 'Northwind' }),
    makeMovie({ id: 'a2', title: 'Northern Star' }),
  ],
};

/** The movie Then pill's offer under Drama. */
const MOVIE_NEXT: GenreListPayload = {
  total: 4,
  genres: [{ id: 'g7', name: 'Thriller', count: 4 }],
};

/** The series Then pill's offer under Drama, counted in series. */
const SERIES_NEXT: GenreListPayload = {
  total: 5,
  genres: [
    { id: 'g2', name: 'Comedy', count: 3 },
    { id: 'g5', name: 'Crime', count: 1 },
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
  fetchMock.mockImplementation((input) => {
    const url = String(input);
    if (url.endsWith('/next')) {
      // A Then pill's read (issues #752, #753): each tab its own offer.
      return Promise.resolve(
        okResponse(url.startsWith('/api/series/') ? SERIES_NEXT : MOVIE_NEXT)
      );
    }
    if (url.startsWith('/api/series/genre-less')) {
      return Promise.resolve(okResponse(OTHER));
    }
    if (url.startsWith('/api/series/genre/')) {
      return Promise.resolve(okResponse(DRAMA));
    }
    if (url.startsWith('/api/genre/')) {
      return Promise.resolve(okResponse(ACTION));
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Every titles read the page has asked for, in order. */
function requests(): string[] {
  return fetchMock.mock.calls
    .map(([input]) => String(input))
    .filter((url) => !url.endsWith('/next'));
}

function renderPage(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ThemeProvider theme={theme}>
        <Routes>
          <Route path="/genre/:name" element={<GenrePage />} />
          <Route path="/genre-less" element={<GenrePage mode="other" />} />
          <Route path="/series/:id" element={<LocationProbe />} />
          <Route path="/movie/:id" element={<LocationProbe />} />
          <Route path="/" element={<LocationProbe />} />
        </Routes>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('GenrePage — a genre of series', () => {
  it('loads the series genre read, never the movie one', async () => {
    renderPage('/genre/Drama?tab=series');

    await screen.findByRole('button', { name: 'Harbor Days' });

    expect(requests()).toHaveLength(1);
    expect(requests()[0].split('?')[0]).toBe('/api/series/genre/Drama');
  });

  it('draws Back, the name over N of M titles, search, Sort and the grid', async () => {
    renderPage('/genre/Drama?tab=series');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Drama' })
    ).toBeDefined();
    await screen.findByText('2 of 5 titles');
    const header = screen.getByRole('banner');
    expect(screen.getByRole('button', { name: 'Back' })).toBeDefined();
    expect(
      header.contains(screen.getByRole('textbox', { name: 'Search in Drama' }))
    ).toBe(true);
    expect(
      header.contains(
        screen.getByRole('button', { name: 'Sort: Recently Added' })
      )
    ).toBe(true);
    expect(screen.getByRole('button', { name: 'Harbor Days' })).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Lighthouse Keepers' })
    ).toBeDefined();
  });

  it('opens the series page from a card', async () => {
    renderPage('/genre/Drama?tab=series');

    fireEvent.click(await screen.findByRole('button', { name: 'Harbor Days' }));

    await waitFor(() => expect(pathname()).toBe('/series/s1'));
  });

  it('asks the series read again, with the term, when a search settles', async () => {
    renderPage('/genre/Drama?tab=series');
    await screen.findByRole('button', { name: 'Harbor Days' });

    fireEvent.change(screen.getByRole('textbox', { name: 'Search in Drama' }), {
      target: { value: 'harbor' },
    });

    await waitFor(() => expect(requests()).toHaveLength(2));
    const [path, query] = requests()[1].split('?');
    expect(path).toBe('/api/series/genre/Drama');
    expect(new URLSearchParams(query).get('q')).toBe('harbor');
  });
});

describe('GenrePage — the series with no genre', () => {
  it('loads the genre-less series read and is headed Other series', async () => {
    renderPage('/genre-less?tab=series');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Other series' })
    ).toBeDefined();
    await screen.findByRole('button', { name: 'Loose Tape' });
    expect(requests()[0].split('?')[0]).toBe('/api/series/genre-less');
    expect(screen.getByText('2 titles')).toBeDefined();
  });

  it('opens the series page from a card', async () => {
    renderPage('/genre-less?tab=series');

    fireEvent.click(await screen.findByRole('button', { name: 'Attic Reel' }));

    await waitFor(() => expect(pathname()).toBe('/series/s4'));
  });
});

describe('GenrePage — the Carried sort on series', () => {
  it('loads in the sort the link carried and shows it on the Sort pill', async () => {
    renderPage('/genre/Drama?tab=series&sort=a-z');

    await screen.findByRole('button', { name: 'Harbor Days' });

    const [path, query] = requests()[0].split('?');
    expect(path).toBe('/api/series/genre/Drama');
    expect(new URLSearchParams(query).get('sort')).toBe('a-z');
    expect(
      screen.getByRole('button', { name: 'Sort: Title (A–Z)' })
    ).toBeDefined();
  });
});

describe('GenrePage — Back from a series genre', () => {
  it('returns to the Series tab when nothing is behind it', async () => {
    renderPage('/genre/Drama?tab=series');
    await screen.findByRole('button', { name: 'Harbor Days' });

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(pathname()).toBe('/'));
    expect(new URLSearchParams(search() ?? '').get('tab')).toBe('series');
  });

  it('returns to the Series tab from the Other series page too', async () => {
    renderPage('/genre-less?tab=series');
    await screen.findByRole('button', { name: 'Loose Tape' });

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(pathname()).toBe('/'));
    expect(new URLSearchParams(search() ?? '').get('tab')).toBe('series');
  });
});

describe('GenrePage — without a tab', () => {
  it('stays the movie page: the movie read, cards to the movie, Back to Movies', async () => {
    renderPage('/genre/Action');

    fireEvent.click(await screen.findByRole('button', { name: 'Northwind' }));
    await waitFor(() => expect(pathname()).toBe('/movie/a1'));
    expect(requests()[0].split('?')[0]).toBe('/api/genre/Action');
  });

  it('steps Back to the Movies tab when nothing is behind it', async () => {
    renderPage('/genre/Action');
    await screen.findByRole('button', { name: 'Northwind' });

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(pathname()).toBe('/'));
    expect(search()).toBe('');
  });
});

// 89, Playlists, Phase 2 (issue #838): a playlist has no genre, so the tab
// that is no kind of title reads as Movies.
describe('GenrePage — under ?tab=playlists', () => {
  it('is the movie page: the movie read, cards to the movie', async () => {
    renderPage('/genre/Action?tab=playlists');

    fireEvent.click(await screen.findByRole('button', { name: 'Northwind' }));

    await waitFor(() => expect(pathname()).toBe('/movie/a1'));
    expect(requests().map((url) => url.split('?')[0])).toEqual([
      '/api/genre/Action',
    ]);
  });

  it('steps Back to the Movies tab when nothing is behind it', async () => {
    renderPage('/genre/Action?tab=playlists');
    await screen.findByRole('button', { name: 'Northwind' });

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(pathname()).toBe('/'));
    expect(search()).toBe('');
  });
});

// 80, Second genre, Phase 3 (issue #753): under the Series tab the **Then
// pill** reads the series `next` route, and switching tabs reads that tab's
// **Next genres** again.

/** Every Then pill read the page has asked for, in order. */
function nextRequests(): string[] {
  return fetchMock.mock.calls
    .map(([input]) => String(input))
    .filter((url) => url.endsWith('/next'));
}

/** Lets a test move the URL on, the way the Library tab switch does. */
let goTo: (url: string) => void;

function Navigator() {
  const navigate = useNavigate();
  goTo = (url: string) => navigate(url, { replace: true });
  return null;
}

function renderSwitchable(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ThemeProvider theme={theme}>
        <Routes>
          <Route path="/genre/:name" element={<GenrePage />} />
        </Routes>
        <Navigator />
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('GenrePage: the Then pill on series', () => {
  it('reads the series next route under the Series tab and draws the pill', async () => {
    renderPage('/genre/Drama?tab=series');

    expect(
      await screen.findByRole('button', { name: 'Drama with: Any' })
    ).toBeDefined();
    expect(nextRequests()).toEqual(['/api/series/genre/Drama/next']);
  });

  it('reads the Next genres again when the tab switches', async () => {
    renderSwitchable('/genre/Drama');
    await screen.findByRole('button', { name: 'Drama with: Any' });
    expect(nextRequests()).toEqual(['/api/genre/Drama/next']);

    act(() => goTo('/genre/Drama?tab=series'));

    await waitFor(() => expect(nextRequests()).toHaveLength(2));
    expect(nextRequests()[1]).toBe('/api/series/genre/Drama/next');

    act(() => goTo('/genre/Drama'));

    await waitFor(() => expect(nextRequests()).toHaveLength(3));
    expect(nextRequests()[2]).toBe('/api/genre/Drama/next');
  });
});

// Issue #761, Genre header fit: the search in `GenreLayout`'s `headerStart`,
// on the first line beside the heading; the Then pills and Sort in its
// `headerEnd`, the **Genre header end**, one box that wraps whole.

/** The header's own child that holds the Sort pill: the Genre header end. */
function genreHeaderEnd(): HTMLElement {
  const sort = screen.getByRole('button', { name: /^Sort:/ });
  const end = Array.from(screen.getByRole('banner').children).find((child) =>
    child.contains(sort)
  );
  if (!(end instanceof HTMLElement)) {
    throw new Error('The header holds no box with the Sort pill.');
  }
  return end;
}

/** The search in the start, the end one unbreakable box after it. */
function expectSearchStartAndEnd() {
  const header = screen.getByRole('banner');
  const heading = screen.getByRole('heading', { level: 1 });
  const searchBox = screen.getByRole('textbox');
  const end = genreHeaderEnd();

  expect(header.contains(searchBox)).toBe(true);
  expect(end.contains(searchBox)).toBe(false);
  expect(comesBefore(heading, searchBox)).toBe(true);
  expect(comesBefore(searchBox, end)).toBe(true);

  const style = getComputedStyle(end);
  expect(style.flexWrap).toBe('nowrap');
  expect(style.marginLeft).toBe('auto');
  return end;
}

describe('GenrePage: the search in the start, the pills and Sort in the end', () => {
  it('draws a genre of movies so', async () => {
    renderPage('/genre/Action');

    await screen.findByRole('heading', { level: 1, name: 'Action' });
    const pill = await screen.findByRole('button', {
      name: 'Action with: Any',
    });

    const end = expectSearchStartAndEnd();
    expect(end.contains(pill)).toBe(true);
  });

  it('draws a genre of series so', async () => {
    renderPage('/genre/Drama?tab=series');

    await screen.findByRole('heading', { level: 1, name: 'Drama' });
    const pill = await screen.findByRole('button', { name: 'Drama with: Any' });

    const end = expectSearchStartAndEnd();
    expect(end.contains(pill)).toBe(true);
  });

  it('draws the other mode so, its end Sort alone', async () => {
    renderPage('/genre-less?tab=series');

    await screen.findByRole('heading', { level: 1, name: 'Other series' });
    await screen.findByRole('button', { name: 'Loose Tape' });

    const end = expectSearchStartAndEnd();
    expect(end.contains(screen.getByRole('button', { name: /^Sort:/ }))).toBe(
      true
    );
    expect(screen.queryByRole('button', { name: / with: / })).toBeNull();
  });
});
