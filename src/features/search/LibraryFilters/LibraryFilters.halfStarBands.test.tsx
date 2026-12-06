import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { LibraryFilters } from './LibraryFilters';
import { theme } from '@/styles/theme';
import {
  DisplayPreferenceContext,
  type DisplayPreferenceApi,
} from '@/App/useDisplayPreference/useDisplayPreference';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';

// Rating bands, Phase 3 (issue #780): the Rating pill waits for
// `useHalfStarBands()` to answer, as the Genre pill waits for its Row view,
// then lists that mode's chips: `5`, `4+` … `0+` with the switch off, `5`,
// `4.5` … `0` with it on. A band from the other mode still filters and names
// itself on the pill, with no row marked.

/** A household whose Half-star bands read is as given; the Row views landed. */
const household = (halfStarBands: boolean | null) =>
  makeDisplayPreferenceApi({
    movieRowView: 'genre',
    seriesRowView: 'genre',
    halfStarBands,
  } as Partial<DisplayPreferenceApi>);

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

async function renderFilters(halfStarBands: boolean | null, url = '/') {
  render(
    <MemoryRouter initialEntries={[url]}>
      <DisplayPreferenceContext.Provider value={household(halfStarBands)}>
        <ThemeProvider theme={theme}>
          <LibraryFilters />
        </ThemeProvider>
      </DisplayPreferenceContext.Provider>
    </MemoryRouter>
  );
  await act(async () => undefined);
}

const ratingPill = (value: string) =>
  screen.getByRole('button', { name: `Rating: ${value}` });

/** Opens the pill and answers its rows' labels. */
function openRows(value: string): HTMLElement[] {
  const control = ratingPill(value);
  act(() => control.focus());
  fireEvent.click(control);
  return within(control.parentElement as HTMLElement).getAllByRole('menuitem');
}

const labels = (rows: HTMLElement[]) => rows.map((row) => row.textContent);

describe('LibraryFilters: the Rating pill waits for the switch', () => {
  it('draws no Rating pill until the read lands', async () => {
    await renderFilters(null);

    expect(screen.queryByRole('button', { name: /^Rating:/ })).toBeNull();
  });

  it('lists the whole-star chips with the switch off', async () => {
    await renderFilters(false);

    expect(labels(openRows('All ratings'))).toEqual([
      'All ratings',
      '5',
      '4+',
      '3+',
      '2+',
      '1+',
      '0+',
    ]);
  });

  it('lists 5, 4.5 down to 0 with the switch on', async () => {
    await renderFilters(true);

    expect(labels(openRows('All ratings'))).toEqual([
      'All ratings',
      '5',
      '4.5',
      '4',
      '3.5',
      '3',
      '2.5',
      '2',
      '1.5',
      '1',
      '0.5',
      '0',
    ]);
  });
});

describe('LibraryFilters: a band from the other mode', () => {
  it('names a whole-star band on the pill under the switch, with no row marked', async () => {
    await renderFilters(true, '/?rating=6-8');

    const rows = openRows('3+');

    expect(
      rows.filter((row) => row.getAttribute('aria-current') === 'true')
    ).toEqual([]);
  });

  it('names a half-star band on the pill with the switch off, with no row marked', async () => {
    await renderFilters(false, '/?rating=5-6');

    const rows = openRows('2.5');

    expect(
      rows.filter((row) => row.getAttribute('aria-current') === 'true')
    ).toEqual([]);
  });
});
