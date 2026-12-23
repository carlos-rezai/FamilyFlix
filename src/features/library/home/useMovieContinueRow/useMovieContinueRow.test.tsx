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

import { useMovieContinueRow } from './useMovieContinueRow';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';

/**
 * 87, Continue edit, the refactor (issue #820): the films' Continue row, one
 * wiring for both movie bodies. Given the films a body last read and its
 * reload, it answers their cards and removes one through that film's own
 * route. What a removal does past that is `useContinueRemoval`'s.
 */

const FILMS = [
  makeMovie({ id: 'm1', title: 'Die Hard', resumePositionSeconds: 600 }),
  makeMovie({ id: 'm2', title: 'Amelie', resumePositionSeconds: 300 }),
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

function renderRow(films: typeof FILMS | undefined) {
  const reload = vi.fn();
  const { result } = renderHook(() => useMovieContinueRow(films, reload), {
    wrapper,
  });
  return { reload, row: result };
}

describe('useMovieContinueRow', () => {
  it('answers the films’ cards, in the order read', () => {
    const { row } = renderRow(FILMS);

    expect(row.current.cards.map(({ id, title }) => [id, title])).toEqual([
      ['m1', 'Die Hard'],
      ['m2', 'Amelie'],
    ]);
    expect(row.current.cards[0].resumeLabel).toBe('Resume · 10:00 of 1:30:00');
  });

  it('answers no card before a read has landed', () => {
    const { row } = renderRow(undefined);

    expect(row.current.cards).toEqual([]);
  });

  it('removes a film through its own route, then reads the body again', async () => {
    const { row, reload } = renderRow(FILMS);

    act(() => row.current.remove('m1'));

    expect(row.current.cards.map(({ id }) => id)).toEqual(['m2']);
    expect(reload).not.toHaveBeenCalled();
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(writes()).toEqual([
      { url: '/api/movies/m1/continue-removed', body: { value: true } },
    ]);
  });

  it('undoes it through the same route', async () => {
    const { row, reload } = renderRow(FILMS);
    act(() => row.current.remove('m1'));

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(reload).toHaveBeenCalledTimes(2));
    expect(writes()[1]).toEqual({
      url: '/api/movies/m1/continue-removed',
      body: { value: false },
    });
  });
});
