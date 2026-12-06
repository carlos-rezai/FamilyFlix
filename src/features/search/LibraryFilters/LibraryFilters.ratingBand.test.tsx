import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, useLocation } from 'react-router-dom';

import { LibraryFilters } from './LibraryFilters';
import { theme } from '@/styles/theme';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { useQueryParamWriter } from '@/hooks/useQueryParamWriter/useQueryParamWriter';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { drawnStars, starFilled } from '@/test-support/drawnStars/drawnStars';

// Rating bands (issue #779): the pill picks a **Rating band** from the
// whole-star chips; it draws its star then the chip's label, All ratings
// included, and is named by its caption _Rating_.

const HOUSEHOLD = makeDisplayPreferenceApi({
  movieRowView: 'genre',
  seriesRowView: 'genre',
  halfStarBands: false,
});

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/genres')) {
        return Promise.resolve(okResponse({ total: 0, genres: [] }));
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The URL, and a Series tab written as `LibraryTabs` writes it. */
function Probe() {
  const location = useLocation();
  const setParam = useQueryParamWriter();
  return (
    <>
      <div data-testid="url">{`${location.pathname}${location.search}`}</div>
      <button
        type="button"
        onClick={() => setParam('tab', 'series', 'movies', ['q'])}
      >
        Series tab
      </button>
    </>
  );
}

async function renderFilters(url = '/') {
  render(
    <MemoryRouter initialEntries={[url]}>
      <DisplayPreferenceContext.Provider value={HOUSEHOLD}>
        <ThemeProvider theme={theme}>
          <LibraryFilters />
        </ThemeProvider>
      </DisplayPreferenceContext.Provider>
      <Probe />
    </MemoryRouter>
  );
  await act(async () => undefined);
}

const ratingPill = (value: string) =>
  screen.getByRole('button', { name: `Rating: ${value}` });

/** What the pill draws, its chevron aside. */
const drawn = (pill: HTMLElement) =>
  (pill.textContent ?? '').replace('▾', '').replace(/\s+/g, ' ').trim();

/** The pill's drawn star: one full `StarIcon` before the value (log 83). */
function expectOneStar(pill: HTMLElement) {
  const stars = drawnStars(pill);
  expect(stars).toHaveLength(1);
  expect(starFilled(stars[0])).toBe(100);
}

function openRating(value: string): HTMLElement {
  const control = ratingPill(value);
  act(() => control.focus());
  fireEvent.click(control);
  return control;
}

const currentUrl = () => screen.getByTestId('url').textContent;

describe('LibraryFilters: the Rating pill over a band', () => {
  it('reads 3+ after its star for the band 6-8, named Rating: 3+', async () => {
    await renderFilters('/?rating=6-8');

    expect(drawn(ratingPill('3+'))).toBe('3+');
    expectOneStar(ratingPill('3+'));
  });

  it('reads 5 after its star for the top band', async () => {
    await renderFilters('/?rating=10');

    expect(drawn(ratingPill('5'))).toBe('5');
    expectOneStar(ratingPill('5'));
  });

  it('reads All ratings after its star when no band is held', async () => {
    await renderFilters('/');

    expect(drawn(ratingPill('All ratings'))).toBe('All ratings');
    expectOneStar(ratingPill('All ratings'));
  });

  it('lists the whole-star chips under All ratings, the held one marked', async () => {
    await renderFilters('/?rating=6-8');

    const control = openRating('3+');
    const rows = within(control.parentElement as HTMLElement).getAllByRole(
      'menuitem'
    );

    expect(rows.map((row) => row.textContent)).toEqual([
      'All ratings',
      '5',
      '4+',
      '3+',
      '2+',
      '1+',
      '0+',
    ]);
    expect(
      screen.getByRole('menuitem', { name: '3+' }).getAttribute('aria-current')
    ).toBe('true');
  });

  it('writes the chosen chip to the URL as its band', async () => {
    await renderFilters('/');

    openRating('All ratings');
    fireEvent.click(screen.getByRole('menuitem', { name: '4+' }));

    expect(currentUrl()).toBe('/?rating=8-10');
  });

  it('keeps a band held across the Movies/Series switch', async () => {
    await renderFilters('/?rating=6-8');

    fireEvent.click(screen.getByRole('button', { name: 'Series tab' }));
    await act(async () => undefined);

    expect(currentUrl()).toBe('/?rating=6-8&tab=series');
    expect(drawn(ratingPill('3+'))).toBe('3+');
    expectOneStar(ratingPill('3+'));
  });
});
