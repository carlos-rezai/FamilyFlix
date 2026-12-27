import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { ImportFlow } from './ImportFlow';
import type { ImportRun } from '@/types';
import { theme } from '@/styles/theme';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import {
  LocationProbe,
  navigationType,
  pathname,
  search,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeImportRun } from '@/test-support/makeImportRun/makeImportRun';
import {
  notFoundResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';

/**
 * 23 — Enrichment, Phase 9: "from the import" (issue #212).
 *
 * `ImportRun.enrich` chooses where _Finish_ goes: on a run without it, the push
 * to `/` it always was. The card that set it went with the old setup (94, issue
 * #924); _Just what was added_ goes with the rest of the old import.
 *
 * 54, Scan new folders, Phase 6 (issue #497): _Finish_ on a run carrying it
 * **replaces** `/import` with `/enrich?added=<startedAt>`, nothing starting
 * unasked, and Back from there steps to Settings.
 *
 * The seam is `fetch` and the router, as in `ImportFlow.test.tsx`.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;
let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const method = (init?: RequestInit) => (init?.method ?? 'GET').toUpperCase();
const path = (input: RequestInfo | URL) =>
  new URL(String(input), 'http://localhost').pathname;

/**
 * A server with one import, already there: each read answers the next snapshot
 * in `then`, holding the last.
 */
function serve(then: ImportRun[]) {
  let read = 0;
  fetchMock.mockImplementation((input, init) => {
    if (path(input) === '/api/import/current' && method(init) === 'GET') {
      const snapshot = then[Math.min(read, then.length - 1)];
      read += 1;
      return Promise.resolve(okResponse(snapshot));
    }
    return Promise.resolve(notFoundResponse('Not found'));
  });
}

/** The enrichment screen, with the app's one Back rule and nothing else. */
function EnrichStub() {
  const goBack = useGoBack('/settings');
  return (
    <>
      <p>the enrichment setup</p>
      <button type="button" onClick={goBack}>
        Back from enrichment
      </button>
    </>
  );
}

function renderFlow(history: string[] = ['/', '/settings', '/import']) {
  return render(
    <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
      <ThemeProvider theme={theme}>
        <Routes>
          <Route path="/" element={<p>the browse home</p>} />
          <Route path="/settings" element={<p>the settings hub</p>} />
          <Route path="/import" element={<ImportFlow />} />
          <Route path="/enrich" element={<EnrichStub />} />
        </Routes>
        <LocationProbe />
      </ThemeProvider>
    </MemoryRouter>
  );
}

const POLLING = { timeout: 3000 };

/** The run's start, which Finish names as the added Sync's `since`. */
const STARTED_AT = '2026-10-28T09:00:00.000Z';
const REVIEW = {
  found: 2,
  total: 2,
  done: 2,
  matched: 2,
  startedAt: STARTED_AT,
};
/** Where Finish on a run carrying `enrich` lands. */
const ADDED_SEARCH = `?added=${encodeURIComponent(STARTED_AT)}`;
/** Finish under either of its names: the run's `enrich` chooses. */
const finish = () =>
  screen.findByRole(
    'button',
    { name: /^(Continue to TMDB sync|Finish and go to library)$/ },
    POLLING
  );

describe('ImportFlow — Finish on a run carrying enrich', () => {
  // Issue #313: it says where it goes, which is not the library.
  it('reads Continue to TMDB sync', async () => {
    serve([makeImportRun({ ...REVIEW, phase: 'review', enrich: true })]);
    renderFlow();

    expect((await finish()).textContent).toBe('Continue to TMDB sync');
  });

  it('replaces /import with /enrich?added=<startedAt>', async () => {
    serve([makeImportRun({ ...REVIEW, phase: 'review', enrich: true })]);
    renderFlow();

    fireEvent.click(await finish());

    expect(pathname()).toBe('/enrich');
    expect(search()).toBe(ADDED_SEARCH);
    expect(navigationType()).toBe('REPLACE');
    expect(screen.getByText('the enrichment setup')).toBeDefined();
    // Nothing starts unasked: no enrichment is posted on the way.
    expect(
      fetchMock.mock.calls.some(
        ([i, n]) => path(i).startsWith('/api/enrichment') && method(n) !== 'GET'
      )
    ).toBe(false);
  });

  // #327: the import is over once its review hands on to the Sync, so it is
  // let go rather than left as the **Current run** for the next `/import`.
  it('lets the import go on the way to the Sync', async () => {
    serve([makeImportRun({ ...REVIEW, phase: 'review', enrich: true })]);
    renderFlow();

    fireEvent.click(await finish());

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(
          ([i, n]) =>
            path(i) === '/api/import/current/cancel' && method(n) === 'POST'
        )
      ).toHaveLength(1)
    );
  });

  it('steps back onto Settings from the enrichment screen, not back onto Import', async () => {
    serve([makeImportRun({ ...REVIEW, phase: 'review', enrich: true })]);
    renderFlow();
    fireEvent.click(await finish());

    fireEvent.click(
      screen.getByRole('button', { name: 'Back from enrichment' })
    );

    expect(pathname()).toBe('/settings');
    expect(navigationType()).toBe('POP');
  });
});

describe('ImportFlow — Finish on a run without enrich', () => {
  it('reads Finish and go to library', async () => {
    serve([makeImportRun({ ...REVIEW, phase: 'review', enrich: false })]);
    renderFlow();

    expect((await finish()).textContent).toBe('Finish and go to library');
  });

  it('goes home', async () => {
    serve([makeImportRun({ ...REVIEW, phase: 'review', enrich: false })]);
    renderFlow();

    fireEvent.click(await finish());

    expect(pathname()).toBe('/');
    expect(navigationType()).toBe('PUSH');
  });
});

// 30 — Library folders, Phase 4 (issue #271): a **Folder scan** carries the
// box from the Library folders page on the same `ImportRun.enrich`, so its
// _Finish_ reads it exactly as a sheet run's does.
describe('ImportFlow — Finish on a Folder scan', () => {
  const FROM_SETTINGS = ['/', '/settings', '/import'];

  it('replaces /import with /enrich?added=<startedAt> when the scan was ticked', async () => {
    serve([
      makeImportRun({
        ...REVIEW,
        phase: 'review',
        source: 'folders',
        enrich: true,
      }),
    ]);
    renderFlow(FROM_SETTINGS);

    fireEvent.click(await finish());

    expect(pathname()).toBe('/enrich');
    expect(search()).toBe(ADDED_SEARCH);
    expect(navigationType()).toBe('REPLACE');
  });

  it('lands on the library when the scan was not ticked', async () => {
    serve([
      makeImportRun({
        ...REVIEW,
        phase: 'review',
        source: 'folders',
        enrich: false,
      }),
    ]);
    renderFlow(FROM_SETTINGS);

    fireEvent.click(await finish());

    expect(pathname()).toBe('/');
    expect(screen.getByText('the browse home')).toBeDefined();
  });
});
