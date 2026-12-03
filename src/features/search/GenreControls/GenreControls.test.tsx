import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';

import { GenreControls } from './GenreControls';
import { theme } from '@/styles/theme';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';

/**
 * The prototype's option list, in the prototype's order — deliberately not the
 * declaration order of `MovieSort` — paired with the slug each one writes. The
 * genre header offers the same five as the home, so there is no second
 * vocabulary to learn on the way into a genre.
 */
const SORT_OPTIONS = [
  ['Recently Added', 'recently-added'],
  ['Title (A–Z)', 'a-z'],
  ['Year', 'year'],
  ['Unwatched First', 'unwatched-first'],
  ['Highest Rated', 'highest-rated'],
] as const;

function UrlProbe() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <>
      <div data-testid="url">{`${location.pathname}${location.search}`}</div>
      <button type="button" onClick={() => navigate('/genre/Action')}>
        Open genre
      </button>
      <button type="button" onClick={() => navigate('/movie/a1')}>
        Open movie
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        Back
      </button>
    </>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  // The Next genres answer an empty list, so no Then pill is drawn and the
  // claims below stand on the Sort pill alone.
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(okResponse({ total: 0, genres: [] })))
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/**
 * The controls mounted on the genre route, with the home and a movie routed
 * beside them, so arriving and leaving are real navigations rather than a
 * remount at a different address; handed back once the Next genres land.
 *
 * `useNextGenres` fetches on mount, so its state update arrives after the
 * synchronous render, outside `act`, which React is right to warn about. The
 * settle belongs here rather than in the hook, which is behaving correctly: a
 * header that renders before its Then pill's read arrives is the point.
 */
async function renderControls(entries: string[] = ['/genre/Action']) {
  const view = render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <ThemeProvider theme={theme}>
        <Routes>
          <Route path="/" element={<span>Browse home</span>} />
          <Route path="/genre/:name" element={<GenreControls />} />
          <Route path="/movie/:id" element={<span>Movie</span>} />
        </Routes>
      </ThemeProvider>
      <UrlProbe />
    </MemoryRouter>
  );
  await act(async () => undefined);
  return view;
}

function currentUrl() {
  return screen.getByTestId('url').textContent;
}

function press(name: string) {
  act(() => {
    screen.getByRole('button', { name }).click();
  });
}

/** The sort pill, found by the name it announces. */
const pill = (value = 'Recently Added') =>
  screen.getByRole('button', { name: `Sort: ${value}` });

/** Opens it the way a keyboard user does — focus the pill, then activate it. */
function openSort(value?: string) {
  const control = pill(value);
  act(() => control.focus());
  fireEvent.click(control);
  return control;
}

/**
 * The rows of the open panel, in the order they are drawn. Scoped to the pill's
 * own slot, which holds the trigger and its panel and nothing else.
 */
function openOptionLabels(trigger: HTMLElement = pill()): string[] {
  return within(trigger.parentElement as HTMLElement)
    .queryAllByRole('menuitem')
    .map((row) => row.textContent ?? '');
}

function chooseSort(label: string, from?: string) {
  openSort(from);
  act(() => {
    screen.getByRole('menuitem', { name: label }).click();
  });
}

describe('GenreControls: no search', () => {
  it('draws the Then pills and Sort, and leaves the search to GenreSearch', async () => {
    // Issue #761: the search sits on the Genre header's first line, apart
    // from the Genre header end these controls fill.
    await renderControls(['/genre/Action?q=north']);

    expect(screen.queryByRole('textbox')).toBeNull();
    expect(pill()).toBeTruthy();
  });
});

describe('GenreControls — the sort pill', () => {
  it('shows the order a plain genre page is already in', async () => {
    await renderControls(['/genre/Action']);

    expect(pill('Recently Added').textContent).toContain('Recently Added');
  });

  it('shows the order the URL is carrying', async () => {
    await renderControls(['/genre/Action?sort=highest-rated']);

    expect(pill('Highest Rated')).toBeTruthy();
  });

  it('names every order the way the prototype writes it', async () => {
    for (const [label, slug] of SORT_OPTIONS) {
      const view = await renderControls([`/genre/Action?sort=${slug}`]);

      expect(pill(label)).toBeTruthy();

      view.unmount();
    }
  });

  it('says “Sort”, so the pill is not a value with no subject', async () => {
    await renderControls(['/genre/Action']);

    expect(pill().textContent).toContain('Sort');
  });

  it('lists the same five orders as the home, in the prototype’s order', async () => {
    await renderControls(['/genre/Action']);

    openSort();

    expect(openOptionLabels()).toEqual(SORT_OPTIONS.map(([label]) => label));
  });

  it('writes the order the chosen row stands for', async () => {
    await renderControls(['/genre/Action']);

    chooseSort('Title (A–Z)');

    expect(currentUrl()).toBe('/genre/Action?sort=a-z');
  });

  it('takes the parameter back off when the default order is chosen again', async () => {
    await renderControls(['/genre/Action?sort=a-z']);

    chooseSort('Recently Added', 'Title (A–Z)');

    expect(currentUrl()).toBe('/genre/Action');
  });
});

describe('GenreControls: the order beside a search', () => {
  it('leaves the search alone when a new order is chosen', async () => {
    await renderControls(['/genre/Action?q=north']);

    chooseSort('Year');

    const written = new URLSearchParams(String(currentUrl()).split('?')[1]);
    expect(written.get('q')).toBe('north');
    expect(written.get('sort')).toBe('year');
  });

  it('costs no history when the order is changed either', async () => {
    await renderControls(['/genre/Action']);

    chooseSort('Year');
    chooseSort('Highest Rated', 'Year');

    press('Open movie');
    press('Back');
    // Arriving remounts the controls, whose read lands here.
    await act(async () => undefined);
    expect(currentUrl()).toBe('/genre/Action?sort=highest-rated');

    press('Back');
    expect(currentUrl()).toBe('/genre/Action?sort=highest-rated');
  });
});
