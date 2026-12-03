import { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';

import { GenreSearch } from './GenreSearch';
import { theme } from '@/styles/theme';

/** How long the typing has to stop for before the URL is written. */
const DEBOUNCE_MS = 250;

/**
 * Every URL the router has been at since the test began, in order. It is the
 * only way to see how *many* times the query was written: a replaced entry
 * leaves no trace in history, and "written once" is the claim being made.
 */
let urlLog: string[] = [];

function UrlProbe() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    urlLog.push(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);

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
  urlLog = [];
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/**
 * The search mounted on the genre route, with the home and a movie routed
 * beside it, so arriving and leaving are real navigations rather than a
 * remount at a different address.
 */
function renderSearch(entries: string[] = ['/genre/Action']) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <ThemeProvider theme={theme}>
        <Routes>
          <Route path="/" element={<span>Browse home</span>} />
          <Route path="/genre/:name" element={<GenreSearch />} />
          <Route path="/movie/:id" element={<span>Movie</span>} />
        </Routes>
      </ThemeProvider>
      <UrlProbe />
    </MemoryRouter>
  );
}

/** The search box, found the way a parent finds it: by the name it announces. */
function box(genre = 'Action') {
  return screen.getByRole('textbox', {
    name: `Search in ${genre}`,
  }) as HTMLInputElement;
}

function type(value: string) {
  fireEvent.change(box(), { target: { value } });
}

function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function currentUrl() {
  return screen.getByTestId('url').textContent;
}

function press(name: string) {
  act(() => {
    screen.getByRole('button', { name }).click();
  });
}

/** Every max-width from the box up to the document, nearest first. */
function maxWidthsAbove(element: HTMLElement): string[] {
  const widths: string[] = [];
  for (
    let node: HTMLElement | null = element;
    node;
    node = node.parentElement
  ) {
    widths.push(getComputedStyle(node).maxWidth);
  }
  return widths;
}

describe('GenreSearch: the search box', () => {
  it('is labelled with the genre it searches inside', () => {
    // "Search in Action", not "Search your movies": this box narrows one
    // shelf, and the caption is the only thing on screen that says so.
    renderSearch(['/genre/Action']);

    expect(box()).toBeTruthy();
  });

  it('names a genre whose name has a space in it, decoded', () => {
    renderSearch(['/genre/Science%20Fiction']);

    expect(box('Science Fiction')).toBeTruthy();
  });

  it('is the Genre header Search bar, 250px at most', () => {
    renderSearch(['/genre/Action']);

    expect(maxWidthsAbove(box())).toContain('250px');
  });

  it('starts empty on a plain genre page', () => {
    renderSearch(['/genre/Action']);

    expect(box().value).toBe('');
  });

  it('starts empty even when the home was carrying a search', () => {
    // A fresh, narrower search: the home's term does not follow the parent
    // into the genre, so the shelf they asked to see whole opens whole.
    renderSearch(['/?q=lighthouse']);

    press('Open genre');

    expect(box().value).toBe('');
    expect(currentUrl()).toBe('/genre/Action');
  });

  it('opens filled from the URL, so a shared or bookmarked search reads back', () => {
    renderSearch(['/genre/Action?q=north']);

    expect(box().value).toBe('north');
  });

  it('keeps up with the typing, showing each keystroke before anything is written', () => {
    renderSearch(['/genre/Action']);

    type('n');
    expect(box().value).toBe('n');

    type('no');
    expect(box().value).toBe('no');

    type('nor');
    expect(box().value).toBe('nor');

    expect(currentUrl()).toBe('/genre/Action');
  });
});

describe('GenreSearch: when the query is written', () => {
  it('writes nothing while the typing is still going', () => {
    renderSearch(['/genre/Action']);

    type('northwind');
    wait(DEBOUNCE_MS - 1);

    expect(currentUrl()).toBe('/genre/Action');
  });

  it('writes the term once the typing has stopped', () => {
    renderSearch(['/genre/Action']);

    type('northwind');
    wait(DEBOUNCE_MS);

    expect(currentUrl()).toBe('/genre/Action?q=northwind');
  });

  it('writes once for a burst of typing, not once per keystroke', () => {
    // Nine keystrokes, one settled query: the grid follows the typing shortly
    // after it stops rather than thrashing through it.
    renderSearch(['/genre/Action']);

    'northwind'.split('').forEach((_, index) => {
      type('northwind'.slice(0, index + 1));
      wait(50);
    });
    wait(DEBOUNCE_MS);

    expect(urlLog).toEqual(['/genre/Action', '/genre/Action?q=northwind']);
  });

  it('takes the query back off the URL when the box is cleared', () => {
    // An unnarrowed genre is a clean "/genre/Action", never "/genre/Action?q=".
    renderSearch(['/genre/Action?q=north']);

    type('');
    wait(DEBOUNCE_MS);

    expect(currentUrl()).toBe('/genre/Action');
  });

  it('writes a term with a space in it so the URL carries it back intact', () => {
    renderSearch(['/genre/Action']);

    type('comet season');
    wait(DEBOUNCE_MS);

    const written = new URLSearchParams(String(currentUrl()).split('?')[1]);
    expect(written.get('q')).toBe('comet season');
  });

  it('leaves the order alone when the search settles', () => {
    renderSearch(['/genre/Action?sort=a-z']);

    type('northwind');
    wait(DEBOUNCE_MS);

    const written = new URLSearchParams(String(currentUrl()).split('?')[1]);
    expect(written.get('sort')).toBe('a-z');
    expect(written.get('q')).toBe('northwind');
  });

  it('resets the box when the settled query changes underneath it', () => {
    renderSearch(['/genre/Action?q=north']);

    type('northwind');
    press('Open movie');
    press('Back');

    expect(currentUrl()).toBe('/genre/Action?q=north');
    expect(box().value).toBe('north');
  });

  it('costs no history, so one press of Back escapes a search of any length', () => {
    renderSearch(['/genre/Action']);

    ['n', 'nor', 'north', 'northwind'].forEach((term) => {
      type(term);
      wait(DEBOUNCE_MS);
    });

    press('Open movie');
    press('Back');
    expect(currentUrl()).toBe('/genre/Action?q=northwind');

    // Nothing of the abandoned terms is left behind to walk back through.
    press('Back');
    expect(currentUrl()).toBe('/genre/Action?q=northwind');
  });
});
