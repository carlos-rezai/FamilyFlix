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

/**
 * A Then pill on `/genre/Horror`, found by the name it announces: the first is
 * captioned `Horror with`, the second `and` (issue #760).
 */
const thenPill = (value: string, caption = 'Horror with') =>
  screen.findByRole('button', { name: `${caption}: ${value}` });

const queryThenPill = () =>
  screen.queryByRole('button', { name: /^(Horror with|and):/ });

async function choose(from: string, label: string, caption = 'Horror with') {
  const trigger = await thenPill(from, caption);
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

describe('GenreControls: the first Then pill', () => {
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

// 80, Second genre, Phase 4 (issue #754): the second **Then pill**. Drawn after
// the first only when a second is picked and its read of the third's options,
// `next?second=`, has something to offer; a pick writes `?third=`, and a new
// second or _Any_ on the first pill takes the third off.

const THIRDS: GenreListPayload = {
  total: 2,
  genres: [{ id: 'g4', name: 'Action', count: 1 }],
};

/** Answer the first pill's read with `first` and the second's with `second`. */
function serveChain(first: GenreListPayload, second: GenreListPayload) {
  fetchMock.mockImplementation((input) => {
    const requested = String(input);
    if (requested.includes('/next?second=')) {
      return Promise.resolve(okResponse(second));
    }
    if (requested.includes('/next')) {
      return Promise.resolve(okResponse(first));
    }
    return Promise.reject(new Error(`Unexpected request: ${requested}`));
  });
}

const thenPills = () =>
  screen.queryAllByRole('button', { name: /^(Horror with|and):/ });

describe('GenreControls: the second Then pill', () => {
  it('is drawn after the first, before the sort, only once a second is picked', async () => {
    serveChain(NEXT, THIRDS);
    renderControls('/genre/Horror');

    // No second: one pill, and the third's options are never asked.
    await thenPill('Any');
    await act(async () => undefined);
    expect(thenPills()).toHaveLength(1);
    expect(nextRequests()).toEqual(['/api/genre/Horror/next']);

    await choose('Any', 'Comedy');

    const second = await thenPill('Any', 'and');
    const first = await thenPill('Comedy');
    expect(nextRequests()).toContain('/api/genre/Horror/next?second=Comedy');
    const sort = screen.getByRole('button', { name: /^Sort:/ });
    expect(
      first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      second.compareDocumentPosition(sort) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('is not drawn when the chain has nothing to offer at the third rank', async () => {
    serveChain(NEXT, { total: 1, genres: [] });
    renderControls('/genre/Horror?second=Comedy');

    await thenPill('Comedy');
    await waitFor(() =>
      expect(nextRequests()).toContain('/api/genre/Horror/next?second=Comedy')
    );
    await act(async () => undefined);

    expect(thenPills()).toHaveLength(1);
  });

  it('writes ?third= for a pick and shows it as its value', async () => {
    serveChain(NEXT, THIRDS);
    renderControls('/genre/Horror?sort=a-z&second=Comedy');

    await choose('Any', 'Action', 'and');

    expect(written().get('third')).toBe('Action');
    expect(written().get('second')).toBe('Comedy');
    expect(written().get('sort')).toBe('a-z');
    expect(await thenPill('Action', 'and')).toBeTruthy();
  });

  it('a new second on the first pill takes the third off the URL', async () => {
    serveChain(NEXT, THIRDS);
    renderControls('/genre/Horror?second=Comedy&third=Action');

    await thenPill('Action', 'and');
    await choose('Comedy', 'Drama');

    expect(written().get('second')).toBe('Drama');
    expect(written().has('third')).toBe(false);
  });

  it('Any on the first pill takes the third off the URL', async () => {
    serveChain(NEXT, THIRDS);
    renderControls('/genre/Horror?second=Comedy&third=Action');

    await thenPill('Action', 'and');
    await choose('Comedy', 'Any');

    expect(url()).toBe('/genre/Horror');
  });
});

// 80, Second genre, Phase 5 (issue #755): what the pills draw when the read
// gives them nothing to go on. The `other` mode draws none; a failed read
// draws none unless its pick is in the URL, and then draws the pill showing
// the pick with _Any_ alone, which takes it off.

/** Refuse every next-genres read, as a server that is down would. */
function failNext() {
  fetchMock.mockImplementation((input) =>
    Promise.reject(new Error(`network down: ${String(input)}`))
  );
}

/** The open menu's rows under `trigger`, by the label each starts with. */
function rowsUnder(trigger: HTMLElement): string[] {
  act(() => trigger.click());
  return within(trigger.parentElement as HTMLElement)
    .getAllByRole('menuitem')
    .map((row) => (row.textContent ?? '').replace(/[\s\d]+/g, ''));
}

describe('GenreControls: the Then pills with nothing to go on', () => {
  it('draws no pill in the other mode, even with a pick in the URL', async () => {
    serve(NEXT);
    render(
      <MemoryRouter initialEntries={['/genre-less?second=Comedy']}>
        <ThemeProvider theme={theme}>
          <SnackbarProvider>
            <Routes>
              <Route path="/genre-less" element={<GenreControls />} />
            </Routes>
          </SnackbarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await screen.findByRole('button', { name: /^Sort:/ });
    await act(async () => undefined);

    expect(queryThenPill()).toBeNull();
  });

  it('draws no pill after a failed read with no pick in the URL', async () => {
    failNext();
    renderControls('/genre/Horror');

    await waitFor(() => expect(nextRequests()).toHaveLength(1));
    await act(async () => undefined);

    expect(queryThenPill()).toBeNull();
  });

  it('draws the pill showing the pick after a failed read, with Any alone', async () => {
    failNext();
    renderControls('/genre/Horror?second=Comedy');

    const pill = await thenPill('Comedy');

    expect(rowsUnder(pill)).toEqual(['Any']);
  });

  it('takes the pick off with that Any', async () => {
    failNext();
    renderControls('/genre/Horror?second=Comedy&sort=a-z');

    await choose('Comedy', 'Any');

    expect(written().has('second')).toBe(false);
    expect(written().get('sort')).toBe('a-z');
  });

  it('draws the second pill showing the third after its read fails, with Any alone', async () => {
    fetchMock.mockImplementation((input) => {
      const requested = String(input);
      if (requested.includes('/next?second=')) {
        return Promise.reject(new Error('network down'));
      }
      if (requested.includes('/next')) {
        return Promise.resolve(okResponse(NEXT));
      }
      return Promise.reject(new Error(`Unexpected request: ${requested}`));
    });
    renderControls('/genre/Horror?second=Comedy&third=Action');

    const pill = await thenPill('Action', 'and');

    expect(rowsUnder(pill)).toEqual(['Any']);
    act(() =>
      within(pill.parentElement as HTMLElement)
        .getByRole('menuitem', { name: /^Any/ })
        .click()
    );
    expect(written().has('third')).toBe(false);
    expect(written().get('second')).toBe('Comedy');
  });
});

// Genre with (issue #760): the Then pills' captions. The first reads the
// page's Genre, as written, then _with_; the second reads _and_. The caption
// is the pill's accessible name; no pill reads _Then_.

describe('GenreControls: the Then pills read Genre with, and', () => {
  it('captions the first pill Horror with over Any, its accessible name', async () => {
    serve(NEXT);
    renderControls('/genre/Horror');

    const pill = await screen.findByRole('button', {
      name: 'Horror with: Any',
    });

    expect(within(pill).getByText('Horror with')).toBeTruthy();
    expect(pill.textContent).toMatch(/^Horror with\s*Any/);
  });

  it('decodes Science%20Fiction to Science Fiction with', async () => {
    serve(NEXT);
    renderControls('/genre/Science%20Fiction');

    expect(
      await screen.findByRole('button', { name: 'Science Fiction with: Any' })
    ).toBeTruthy();
  });

  it('captions the second pill and, once a second is picked', async () => {
    serveChain(NEXT, THIRDS);
    renderControls('/genre/Horror?second=Comedy');

    await screen.findByRole('button', { name: 'Horror with: Comedy' });
    const second = await screen.findByRole('button', { name: 'and: Any' });

    expect(within(second).getByText('and')).toBeTruthy();
  });

  it('captions the series Genre page the same', async () => {
    serveChain(NEXT, THIRDS);
    renderControls('/genre/Horror?tab=series&second=Comedy');

    expect(
      await screen.findByRole('button', { name: 'Horror with: Comedy' })
    ).toBeTruthy();
    expect(
      await screen.findByRole('button', { name: 'and: Any' })
    ).toBeTruthy();
    expect(nextRequests()).toContain(
      '/api/series/genre/Horror/next?second=Comedy'
    );
  });

  it('draws no pill reading Then', async () => {
    serveChain(NEXT, THIRDS);
    renderControls('/genre/Horror?second=Comedy');

    await waitFor(() =>
      expect(nextRequests()).toContain('/api/genre/Horror/next?second=Comedy')
    );
    await act(async () => undefined);

    expect(screen.getAllByRole('button')).not.toHaveLength(0);
    expect(screen.queryAllByRole('button', { name: /^Then\b/ })).toHaveLength(
      0
    );
    expect(screen.queryByText('Then')).toBeNull();
  });
});
