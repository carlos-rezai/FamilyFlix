import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { EnrichmentFlow } from './EnrichmentFlow';
import type { EnrichmentRun, EnrichmentSummary } from '@/types';
import { theme } from '@/styles/theme';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import {
  createdResponse,
  notFoundResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';

/**
 * 94, Library sync, Phase 13 (issue #925): _Just what was added_ is gone, with
 * the import's hand-off that opened it. `/enrich?added=` reads as `/enrich`.
 * The cases that arrive another way were the old hand-off suite's.
 */

const SUMMARY: EnrichmentSummary = {
  keySet: true,
  online: true,
  libraryFolders: [],
};

/** The run's `startedAt`, as Finish names it. */
const SINCE = '2026-10-28T09:00:00.000Z';
const ADDED_ROUTE = `/enrich?added=${encodeURIComponent(SINCE)}`;

const RUN: EnrichmentRun = {
  id: 'run-1',
  phase: 'running',
  scope: 'picked',
  startedAt: new Date().toISOString(),
  total: 30,
  done: 0,
  enriched: 0,
  currentItem: '',
  log: [],
  decisions: [],
  written: { sheet: false, posters: false },
};

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;
let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

/** The run the server holds on arrival, if any. */
let arriving: EnrichmentRun | null;
/** Holds the summary's answer back while true. */
let summaryHeld: boolean;

const method = (init?: RequestInit) => (init?.method ?? 'GET').toUpperCase();
const path = (input: RequestInfo | URL) =>
  new URL(String(input), 'http://localhost').pathname;
const isStart = (input: RequestInfo | URL, init?: RequestInit) =>
  path(input) === '/api/enrichment' && method(init) === 'POST';

const isSummary = (input: RequestInfo | URL, init?: RequestInit) =>
  path(input) === '/api/enrichment' && method(init) === 'GET';
const sinceOf = (input: RequestInfo | URL) =>
  new URL(String(input), 'http://localhost').searchParams.get('since');

beforeEach(() => {
  arriving = null;
  summaryHeld = false;
  fetchMock = vi.fn<FetchFn>();
  let held: EnrichmentRun | null = null;
  fetchMock.mockImplementation((input, init) => {
    const p = path(input);
    if (isStart(input, init)) {
      held = RUN;
      return Promise.resolve(createdResponse(RUN));
    }
    if (p === '/api/enrichment/current' && method(init) === 'GET') {
      return Promise.resolve(
        (held ?? arriving) === null
          ? notFoundResponse('No details are being fetched')
          : okResponse(held ?? arriving)
      );
    }
    if (isSummary(input, init)) {
      if (summaryHeld) return new Promise<Response>(() => undefined);
      const since = sinceOf(input);
      return Promise.resolve(
        okResponse(since === null ? SUMMARY : { ...SUMMARY, added: 3 })
      );
    }
    if (p === '/api/tmdb/key') {
      return Promise.resolve(okResponse({ key: '0123456789abcdef' }));
    }
    return Promise.resolve(notFoundResponse('Not found'));
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Where Finish leaves the history: Settings, then the replaced entry. */
function renderFlow(history: string[] = ['/', '/settings', ADDED_ROUTE]) {
  return render(
    <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider value={makeDisplayPreferenceApi()}>
          <SnackbarProvider>
            <Routes>
              <Route path="/" element={<p>the browse home</p>} />
              <Route path="/settings" element={<p>the settings hub</p>} />
              <Route path="/enrich" element={<EnrichmentFlow />} />
            </Routes>
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const scopeCard = (name: RegExp) => screen.findByRole('radio', { name });

const ADDED = /Just what was added/;

describe('EnrichmentFlow: an old ?added= link', () => {
  it('draws Pick titles, chosen, and no added card', async () => {
    renderFlow();

    expect((await scopeCard(/Pick titles/)).getAttribute('aria-checked')).toBe(
      'true'
    );
    expect(screen.queryByRole('radio', { name: ADDED })).toBeNull();
  });

  it('reads the summary without since', async () => {
    renderFlow();
    await screen.findAllByRole('radio');

    expect(
      fetchMock.mock.calls.some(
        ([i, n]) => isSummary(i, n) && sinceOf(i) !== null
      )
    ).toBe(false);
  });
});

describe('EnrichmentFlow: arriving any other way', () => {
  it('draws Pick titles alone, chosen, from Settings', async () => {
    renderFlow(['/', '/settings', '/enrich']);

    expect((await scopeCard(/Pick titles/)).getAttribute('aria-checked')).toBe(
      'true'
    );
    expect(screen.getAllByRole('radio')).toHaveLength(1);
    expect(screen.queryByRole('radio', { name: ADDED })).toBeNull();
  });

  it('reads the summary without since', async () => {
    renderFlow(['/', '/settings', '/enrich']);
    await scopeCard(/Pick titles/);

    expect(
      fetchMock.mock.calls.some(
        ([i, n]) => isSummary(i, n) && sinceOf(i) !== null
      )
    ).toBe(false);
  });

  it('no longer reads the retired ?scope=all', async () => {
    renderFlow(['/', '/settings', '/enrich?scope=all']);

    expect((await scopeCard(/Pick titles/)).getAttribute('aria-checked')).toBe(
      'true'
    );
    expect(screen.getAllByRole('radio')).toHaveLength(1);
  });

  it('draws a single-title Fetch details’ one card, not the added card', async () => {
    renderFlow(['/', '/movie/m1', '/enrich?movie=m1']);

    expect(await scopeCard(/Just this movie/)).toBeDefined();
    expect(screen.queryByRole('radio', { name: ADDED })).toBeNull();
  });
});
