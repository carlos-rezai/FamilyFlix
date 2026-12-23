import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  act,
  fireEvent,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { ThemeProvider } from 'styled-components';

import { useSeriesContinueRow } from './useSeriesContinueRow';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeEpisode } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import type { EpisodeContinueEntry } from '@/types';

/**
 * 87, Continue edit, the refactor (issue #820): the series' Continue row, one
 * wiring for both series bodies. An **Episode continue card** carries its
 * episode's id and stands for its series, so a removal goes out under the
 * series' id. What a removal does past that is `useContinueRemoval`'s.
 */

const ENTRIES: EpisodeContinueEntry[] = [
  {
    series: { id: 'harbor', title: 'Harbor & Vine', posterPath: null },
    episode: makeEpisode(2, 4, 'in-progress'),
  },
  {
    series: { id: 'lights', title: 'Lighthouse Keepers', posterPath: null },
    episode: { ...makeEpisode(1, 9, 'in-progress'), seriesId: 'lights' },
  },
];

const fetchMock =
  vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();

/** Every write so far, in order: its route and its body. */
const writes = () =>
  fetchMock.mock.calls.map(([input, init]) => ({
    url: String(input),
    body: JSON.parse(String(init?.body)) as unknown,
  }));

beforeEach(() => {
  fetchMock.mockReset();
  // Every write is echoed, as the route does.
  fetchMock.mockImplementation((_input, init) =>
    Promise.resolve(okResponse(JSON.parse(String(init?.body))))
  );
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <ThemeProvider theme={theme}>
    <SnackbarProvider>{children}</SnackbarProvider>
  </ThemeProvider>
);

function renderRow(entries: EpisodeContinueEntry[] | undefined) {
  const reload = vi.fn();
  const { result } = renderHook(() => useSeriesContinueRow(entries, reload), {
    wrapper,
  });
  return { reload, row: result };
}

describe('useSeriesContinueRow', () => {
  it('answers the entries’ cards by their episodes, in the order read', () => {
    const { row } = renderRow(ENTRIES);

    expect(row.current.cards.map(({ id, title }) => [id, title])).toEqual([
      ['s2e4', 'Harbor & Vine · S02E04'],
      ['s1e9', 'Lighthouse Keepers · S01E09'],
    ]);
  });

  it('answers no card before a read has landed', () => {
    const { row } = renderRow(undefined);

    expect(row.current.cards).toEqual([]);
  });

  it('removes the series, not the episode, then reads the body again', async () => {
    const { row, reload } = renderRow(ENTRIES);

    act(() => row.current.remove('s2e4'));

    expect(row.current.cards.map(({ id }) => id)).toEqual(['s1e9']);
    expect(reload).not.toHaveBeenCalled();
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(writes()).toEqual([
      { url: '/api/series/harbor/continue-removed', body: { value: true } },
    ]);
  });

  it('names the card’s own title in the notice', async () => {
    const { row } = renderRow(ENTRIES);

    act(() => row.current.remove('s2e4'));

    expect(
      await screen.findByText(
        'Removed “Harbor & Vine · S02E04” from Continue Watching.'
      )
    ).toBeDefined();
  });

  it('undoes it through the same route', async () => {
    const { row, reload } = renderRow(ENTRIES);
    act(() => row.current.remove('s2e4'));

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(reload).toHaveBeenCalledTimes(2));
    expect(writes()[1]).toEqual({
      url: '/api/series/harbor/continue-removed',
      body: { value: false },
    });
  });
});
