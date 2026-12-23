import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import type { WatchState } from '@/types';
import { MovieDetail } from './MovieDetail';

/**
 * 88, Watched edit, Phase 6 (issue #831): the film's **Undo notice**. A press
 * on the check that costs a **Resume position** raises one once it is stored,
 * on the real **Snackbar stack**; every other press is silent. Its 7 seconds
 * are `useUndoNotice`'s suite's to prove.
 */

const MARKED = 'Marked “Heat” watched.';
const RESUME = 'Resume · 52:00';

/** What the film was before the press, the stamp included. */
const OLD_STATE: WatchState = {
  watched: false,
  resumePositionSeconds: 3120,
  lastWatchedAt: '2026-06-01T00:00:00.000Z',
};

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

/** Each write's answer, in the order sent, held open until the test gives it. */
let answers: ((response: Response) => void)[];

beforeEach(() => {
  answers = [];
  const heat = makeMovie({
    title: 'Heat',
    status: 'in-progress',
    ...OLD_STATE,
  });
  fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
    init?.method === 'POST'
      ? new Promise<Response>((resolve) => answers.push(resolve))
      : Promise.resolve(okResponse(heat))
  );
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The page over a film 52 minutes in, under the app's own stack. */
async function loadPage() {
  render(
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <MemoryRouter initialEntries={['/movie/m1']}>
          <Routes>
            <Route path="/movie/:id" element={<MovieDetail />} />
            <Route path="/movie/:id/play" element={<h1>Player</h1>} />
          </Routes>
        </MemoryRouter>
      </SnackbarProvider>
    </ThemeProvider>
  );
  await screen.findByRole('button', { name: RESUME });
}

/** Answer the nth write; one never sent fails here, by its number. */
async function answer(index: number, response: Response) {
  expect(answers.length).toBeGreaterThan(index);
  await act(async () => answers[index](response));
}

const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

const mark = () => press(/mark as watched/i);
const unmark = () => press(/watched, click to unmark/i);

const shows = (name: string) => screen.queryByRole('button', { name }) !== null;

/** The page with the film marked, stored, and its _Undo_ standing. */
async function loadMarked() {
  await loadPage();
  mark();
  await answer(0, okResponse({ value: true }));
  expect(screen.queryByText(MARKED)).not.toBeNull();
}

function expectNoNotice() {
  expect(screen.queryByText(MARKED)).toBeNull();
  expect(shows('Undo')).toBe(false);
  expect(shows('Dismiss')).toBe(false);
}

describe('MovieDetail: the check over a Resume position', () => {
  it('offers Undo once the mark is stored, not before', async () => {
    await loadPage();

    mark();
    expect(shows('Play')).toBe(true);
    expectNoNotice();
    await answer(0, okResponse({ value: true }));

    expect(screen.queryByText(MARKED)).not.toBeNull();
    expect(shows('Undo')).toBe(true);
  });

  it('says nothing on unmarking, nor on a mark that costs no position', async () => {
    await loadMarked();

    unmark();
    await answer(1, okResponse({ value: false }));
    expectNoNotice();

    // The first mark spent the position, so this one has none to cost.
    mark();
    await answer(2, okResponse({ value: true }));
    expectNoNotice();
  });

  it('puts the film back in silence when refused, and the next mark still offers Undo', async () => {
    await loadPage();

    mark();
    await answer(0, serverErrorResponse());
    expect(shows(RESUME)).toBe(true);
    expectNoNotice();

    mark();
    await answer(1, okResponse({ value: true }));
    expect(shows('Undo')).toBe(true);
  });
});

describe('MovieDetail: Undo on the check', () => {
  it('brings Resume back at once and posts the old Watch state, reading nothing again', async () => {
    await loadMarked();

    press('Undo');

    expect(shows(RESUME)).toBe(true);
    expect(shows('Mark as watched')).toBe(true);
    expectNoNotice();
    const [input, init] = fetchMock.mock.calls[2];
    expect(String(input)).toBe('/api/movies/m1/watch-state');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual(OLD_STATE);

    await answer(1, okResponse(OLD_STATE));

    expect(shows(RESUME)).toBe(true);
    expectNoNotice();
    // The page's read, the mark and its undo.
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('brings the mark back when refused', async () => {
    await loadMarked();

    press('Undo');
    expect(shows(RESUME)).toBe(true);
    await answer(1, serverErrorResponse());

    expect(shows('Play')).toBe(true);
    expect(shows(RESUME)).toBe(false);
    expect(shows('Mark as watched')).toBe(false);
    expectNoNotice();
  });
});

describe('MovieDetail: how a standing Undo ends', () => {
  it('goes on a second press, at once', async () => {
    await loadMarked();

    unmark();

    expectNoNotice();
  });

  it('is raised only by the latest press', async () => {
    await loadMarked();
    press('Undo');
    await answer(1, okResponse(OLD_STATE));

    // Resume is back, so this mark costs a position, but it is answered late.
    mark();
    unmark();
    await answer(2, okResponse({ value: true }));
    await answer(3, okResponse({ value: false }));

    expectNoNotice();
  });

  it('goes when the page is left', async () => {
    await loadMarked();

    press('Play');

    expect(screen.queryByRole('heading', { name: 'Player' })).not.toBeNull();
    expectNoNotice();
  });

  it('leaves the mark when closed with ✕', async () => {
    await loadMarked();

    press('Dismiss');

    expectNoNotice();
    expect(shows('Play')).toBe(true);
    expect(shows(RESUME)).toBe(false);
    expect(answers).toHaveLength(1);
  });
});
