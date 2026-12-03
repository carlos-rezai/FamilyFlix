import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, waitFor, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { GenreControls } from './GenreControls';
import { theme } from '@/styles/theme';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { LocationProbe, url } from '@/test-support/LocationProbe/LocationProbe';
import type { GenreListPayload } from '@/types';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';

// 80, Second genre, Phase 2 (issue #752): the first **Then pill**. Drawn
// between the Search bar and the Sort pill once its read of the **Next
// genres** lands and only with something to offer; picking writes `?second=`,
// _Any_ takes it off, and no snackbar is drawn.

const NEXT: GenreListPayload = {
  total: 3,
  genres: [
    { id: 'g3', name: 'Drama', count: 1 },
    { id: 'g2', name: 'Comedy', count: 2 },
  ],
};

let fetchMock: ReturnType<
  typeof vi.fn<(input: RequestInfo | URL) => Promise<Response>>
>;

beforeEach(() => {
  fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Answer the next-genres read with `list`, and refuse anything else. */
function serve(list: GenreListPayload) {
  fetchMock.mockImplementation((input) => {
    const requested = String(input);
    if (requested.includes('/next')) {
      return Promise.resolve(okResponse(list));
    }
    return Promise.reject(new Error(`Unexpected request: ${requested}`));
  });
}

/** Every next-genres request issued, as its URL. */
function nextRequests(): string[] {
  return fetchMock.mock.calls
    .map(([input]) => String(input))
    .filter((requested) => requested.includes('/next'));
}

function renderControls(entry = '/genre/Horror') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <Routes>
            <Route path="/genre/:name" element={<GenreControls />} />
          </Routes>
        </SnackbarProvider>
      </ThemeProvider>
      <LocationProbe />
    </MemoryRouter>
  );
}

/** The Then pill, found by the name it announces. */
const thenPill = (value: string) =>
  screen.findByRole('button', { name: `Then: ${value}` });

const queryThenPill = () => screen.queryByRole('button', { name: /^Then:/ });

async function choose(from: string, label: string) {
  const trigger = await thenPill(from);
  act(() => trigger.click());
  act(() => {
    within(trigger.parentElement as HTMLElement)
      .getByRole('menuitem', { name: new RegExp(`^${label}`) })
      .click();
  });
}

function written(): URLSearchParams {
  return new URLSearchParams(String(url()).split('?')[1] ?? '');
}

describe('GenreControls — the first Then pill', () => {
  it('is hidden before its read lands, then drawn between the search and the sort', async () => {
    let answer: (response: Response) => void = () => undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        })
    );
    renderControls('/genre/Horror');

    expect(queryThenPill()).toBeNull();

    await act(async () => {
      answer(okResponse(NEXT));
    });

    const pill = await thenPill('Any');
    expect(nextRequests()).toEqual(['/api/genre/Horror/next']);

    const search = screen.getByRole('textbox', { name: 'Search in Horror' });
    const sort = screen.getByRole('button', { name: /^Sort:/ });
    expect(
      search.compareDocumentPosition(pill) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      pill.compareDocumentPosition(sort) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('is hidden when the Genre has nothing to offer at the next rank', async () => {
    serve({ total: 2, genres: [] });
    renderControls('/genre/Horror');

    await waitFor(() => expect(nextRequests()).toHaveLength(1));
    await act(async () => undefined);

    expect(queryThenPill()).toBeNull();
  });

  it('offers Any with the total, then the Next genres busiest first', async () => {
    serve(NEXT);
    renderControls('/genre/Horror');

    const trigger = await thenPill('Any');
    act(() => trigger.click());

    const rows = within(trigger.parentElement as HTMLElement)
      .getAllByRole('menuitem')
      .map((row) => (row.textContent ?? '').replace(/\s+/g, ''));
    expect(rows).toEqual(['Any3', 'Comedy2', 'Drama1']);
  });

  it('writes ?second= for a pick and shows it as its value', async () => {
    serve(NEXT);
    renderControls('/genre/Horror?sort=a-z');

    await choose('Any', 'Comedy');

    expect(written().get('second')).toBe('Comedy');
    expect(written().get('sort')).toBe('a-z');
    expect(await thenPill('Comedy')).toBeTruthy();
  });

  it('takes ?second= off for Any', async () => {
    serve(NEXT);
    renderControls('/genre/Horror?second=Comedy');

    await choose('Comedy', 'Any');

    expect(written().has('second')).toBe(false);
    expect(url()).toBe('/genre/Horror');
  });

  it('draws no snackbar', async () => {
    serve(NEXT);
    renderControls('/genre/Horror');

    await choose('Any', 'Comedy');

    expect(written().get('second')).toBe('Comedy');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
