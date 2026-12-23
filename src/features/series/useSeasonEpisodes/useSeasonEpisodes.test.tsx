import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ThemeProvider } from 'styled-components';

import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { makeSeriesDetail } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { useSeasonEpisodes } from './useSeasonEpisodes';

/** Season 1: E01 watched, E02 part-watched, E03 not started. Season 2: one. */
const HARBOR = makeSeriesDetail([
  ['watched', 'in-progress', 'unwatched'],
  ['unwatched'],
]);

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

/** The last write's answer, held open until the test gives it. */
let answerSave: (response: Response) => void;

beforeEach(() => {
  fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === 'POST') {
      return new Promise<Response>((resolve) => (answerSave = resolve));
    }
    return Promise.resolve(okResponse(HARBOR));
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The app's **Snackbar stack**, which the marks raise their notices on. */
const wrapper = ({ children }: { children: ReactNode }) => (
  <ThemeProvider theme={theme}>
    <SnackbarProvider>{children}</SnackbarProvider>
  </ThemeProvider>
);

async function loadSeason(number = 1) {
  const view = renderHook(() => useSeasonEpisodes('harbor', number), {
    wrapper,
  });
  await waitFor(() => expect(view.result.current.status).not.toBe('loading'));
  return view;
}

/** Whether each row is marked watched, in order. */
const marks = (view: Awaited<ReturnType<typeof loadSeason>>) =>
  view.result.current.season?.episodes.map(
    (episode) => episode.status === 'watched'
  );

/** The body of the last write, and where it went. */
function lastWrite() {
  const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
  return { url: String(url), body: JSON.parse(String(init?.body)) as unknown };
}

describe('useSeasonEpisodes — the Watched button', () => {
  it('flips the mark at once, before the save answers', async () => {
    const view = await loadSeason();

    act(() => view.result.current.toggleEpisode('s1e3'));

    expect(marks(view)).toEqual([true, false, true]);
    expect(lastWrite()).toEqual({
      url: '/api/episodes/s1e3/watched',
      body: { value: true },
    });
  });

  it('puts back exactly what it changed when the save is refused', async () => {
    const view = await loadSeason();
    const before = view.result.current.season?.episodes;

    act(() => view.result.current.toggleEpisode('s1e2'));
    expect(marks(view)).toEqual([true, true, false]);
    await act(async () => answerSave(serverErrorResponse()));

    await waitFor(() =>
      expect(view.result.current.season?.episodes).toEqual(before)
    );
  });

  it('takes the route’s echo when it differs from what was asked', async () => {
    const view = await loadSeason();

    act(() => view.result.current.toggleEpisode('s1e3'));
    await act(async () => answerSave(okResponse({ value: false })));

    expect(marks(view)).toEqual([true, false, false]);
  });
});

describe('useSeasonEpisodes — the read', () => {
  it('is not-found, with seriesFound, for a season the series does not have', async () => {
    const view = await loadSeason(7);

    expect(view.result.current).toMatchObject({
      status: 'not-found',
      season: null,
      seriesFound: true,
    });
  });
});
