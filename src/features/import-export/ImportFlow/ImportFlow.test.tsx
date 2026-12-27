import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

import { ImportFlow } from './ImportFlow';
import type { ImportProblem, ImportRun } from '@/types';
import { theme } from '@/styles/theme';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import {
  LocationProbe,
  navigationType,
  pathname,
  url,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeImportRun } from '@/test-support/makeImportRun/makeImportRun';
import {
  noContentResponse,
  notFoundResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';

/**
 * 13 — Bulk import, Phase 2: "the tracer bullet" (issue #125), "cancel,
 * re-attach and the already-in-library skip" (issue #126), and Phase 4:
 * "problems and review" (issue #129) — the **Review step** with its tiles and
 * its **Needs attention** list: _Skip_ sends the `DELETE`, the row goes and
 * the tile counts down, on a `404` just the same; _Resolve_ lands on the form
 * in import context; `✓ All done` once the last row is gone. Phase 7 (issue
 * #133) adds the poll that fails: the running step stays, showing the last
 * snapshot, until a poll answers again.
 *
 * The **Import flow** organism: the header row from `feat.ImportFlow.dc.html`
 * and one of two steps under it, driven by the **Run hook**. The seam is
 * `fetch` and the router — what the maintainer types, presses and sees, and
 * where the screen lands — never the hook or the steps by themselves.
 *
 * The screen asks for the **Current run** on arrival: a run already going is
 * shown as the running step. _Cancel import_ sends the cancel, and with no run
 * nothing is under the header: since 94 (issue #924) an import is set up and
 * started from `library-sync`'s own `ImportSetup`.
 *
 * Polling is real time here, 500 ms a poll, so a run walked through to the
 * **Review step** takes about a second of wall clock. That is the cost of
 * asserting the review is reached by the screen's own polling and not by a
 * snapshot handed in.
 */

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

beforeEach(() => {
  fetchMock =
    vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const isCurrent = (input: RequestInfo | URL, init?: RequestInit) =>
  String(input).endsWith('/api/import/current') &&
  (init?.method ?? 'GET').toUpperCase() === 'GET';
const isCancel = (input: RequestInfo | URL, init?: RequestInit) =>
  String(input).endsWith('/api/import/current/cancel') &&
  init?.method?.toUpperCase() === 'POST';
const isDismiss = (input: RequestInfo | URL, init?: RequestInit) =>
  /\/api\/import\/current\/problems\/[^/]+$/.test(String(input)) &&
  init?.method?.toUpperCase() === 'DELETE';

const isApply = (input: RequestInfo | URL, init?: RequestInit) =>
  /\/api\/import\/current\/problems\/[^/]+\/apply$/.test(String(input)) &&
  init?.method?.toUpperCase() === 'POST';

const isPick = (input: RequestInfo | URL, init?: RequestInit) =>
  /\/api\/import\/current\/problems\/[^/]+\/pick$/.test(String(input)) &&
  init?.method?.toUpperCase() === 'POST';

const isImportAs = (input: RequestInfo | URL, init?: RequestInit) =>
  /\/api\/import\/current\/problems\/[^/]+\/import$/.test(String(input)) &&
  init?.method?.toUpperCase() === 'POST';

/** The reads of the current route so far. */
const reads = () => fetchMock.mock.calls.filter(([i, n]) => isCurrent(i, n));

/**
 * A server with one run at a time, already going when the screen opens: each
 * read of `current` answers the next snapshot in `then`, holding the last for
 * every read after. A cancel answers `204` and the run is gone. `hold`, when
 * given, is awaited before the first read answers, so a test can look at the
 * screen while it does not know yet.
 */
function serve(
  then: ImportRun[],
  {
    hold,
    dismiss = () => noContentResponse(),
    pick = () => noContentResponse(),
    importAs = () => noContentResponse(),
  }: {
    hold?: Promise<void>;
    /** What a `DELETE` of a problem answers — `204` unless a test says. */
    dismiss?: () => Response;
    /** What a Folder picker press answers — `204` unless a test says. */
    pick?: () => Response;
    /** What an Import as press answers — `204` unless a test says. */
    importAs?: () => Response;
  } = {}
) {
  let read = 0;
  let running = true;
  fetchMock.mockImplementation(async (input, init) => {
    if (isCancel(input, init)) {
      running = false;
      return noContentResponse();
    }
    if (isDismiss(input, init)) {
      return dismiss();
    }
    if (isApply(input, init)) {
      return noContentResponse();
    }
    if (isPick(input, init)) {
      return pick();
    }
    if (isImportAs(input, init)) {
      return importAs();
    }
    if (isCurrent(input, init)) {
      if (read === 0 && hold !== undefined) {
        await hold;
      }
      if (!running) {
        return notFoundResponse('No import is running');
      }
      const snapshot = then[Math.min(read, then.length - 1)];
      read += 1;
      return okResponse(snapshot);
    }
    throw new Error(`Unexpected request: ${String(input)}`);
  });
}

/**
 * The settings hub, with the one row that leads into this screen — and a Back
 * of its own on the app's one rule, because a journey out of Import is two
 * presses and the second one is the hub's. Only one route renders at a time,
 * so this pill and Import's never answer the same query.
 */
function SettingsStub() {
  const navigate = useNavigate();
  const goBack = useGoBack();
  return (
    <>
      <p>the settings hub</p>
      <button type="button" onClick={() => navigate('/import')}>
        Import library
      </button>
      <button type="button" onClick={goBack}>
        Back
      </button>
    </>
  );
}

/**
 * Import opened from Settings, so Back has somewhere to go — the state the
 * one route into this screen actually creates.
 */
function renderFlow(history: string[] = ['/', '/settings', '/import']) {
  return render(
    <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
      <ThemeProvider theme={theme}>
        <Routes>
          <Route path="/" element={<p>the browse home</p>} />
          <Route path="/settings" element={<SettingsStub />} />
          <Route path="/import" element={<ImportFlow />} />
          <Route path="/add" element={<p>the add form</p>} />
        </Routes>
        <LocationProbe />
      </ThemeProvider>
    </MemoryRouter>
  );
}

/** Long enough for two polls at 500 ms, with room. */
const POLLING = { timeout: 3000 };

/** The running step is on screen: its headline for the phase. */
const runningStep = (headline = 'Importing movies…') =>
  screen.findByText(headline, undefined, POLLING);

describe('ImportFlow — the header', () => {
  it('renders the heading and the lede the prototype draws', () => {
    serve([makeImportRun()]);
    renderFlow();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Import library' })
    ).toBeDefined();
    expect(
      screen.getByText(
        'Bulk-migrate your spreadsheet and movie folders in one pass.'
      )
    ).toBeDefined();
  });

  it('returns to Settings from Back', () => {
    serve([makeImportRun()]);
    renderFlow();

    fireEvent.click(screen.getByRole('button', { name: /back/i }));

    expect(pathname()).toBe('/settings');
  });
});

/**
 * Re-attaching: the screen asks for `current` on arrival, so a fresh mount
 * with a run already going — arriving mid-run, a reload, or leaving and
 * coming back — is the running step.
 */
describe('ImportFlow — a run already in progress', () => {
  it('shows the running step on arrival, once the read answers', async () => {
    let answer: () => void = () => undefined;
    const hold = new Promise<void>((resolve) => {
      answer = resolve;
    });
    serve(
      [makeImportRun({ phase: 'importing', total: 4, done: 2, matched: 4 })],
      { hold }
    );
    renderFlow();

    // Not known yet: no step is offered.
    expect(screen.queryByText('Importing movies…')).toBeNull();

    answer();

    expect(await runningStep()).toBeDefined();
    expect(screen.getByText('2 of 4 imported')).toBeDefined();
    expect(screen.getByRole('progressbar')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Cancel import' })).toBeDefined();
  });

  it('shows a run arriving mid-scan as the scanning step', async () => {
    serve([makeImportRun({ phase: 'scanning', found: 7 })]);
    renderFlow();

    expect(await runningStep('Scanning your library…')).toBeDefined();
    expect(screen.getByText('Found 7 folders so far')).toBeDefined();
  });

  it('shows a run already in review as the review step', async () => {
    serve([
      makeImportRun({
        phase: 'review',
        found: 2,
        total: 2,
        done: 2,
        matched: 2,
      }),
    ]);
    renderFlow();

    expect(await screen.findByText('✓ All done')).toBeDefined();
  });

  it('keeps refreshing the re-attached run from each poll', async () => {
    serve([
      makeImportRun({ phase: 'importing', total: 4, done: 2, matched: 4 }),
      makeImportRun({ phase: 'importing', total: 4, done: 3, matched: 4 }),
    ]);
    renderFlow();

    expect(await runningStep()).toBeDefined();
    expect(
      await screen.findByText('3 of 4 imported', undefined, POLLING)
    ).toBeDefined();
  });

  it('shows the running step again after leaving for Settings and coming back', async () => {
    serve([
      makeImportRun({ phase: 'importing', total: 2, done: 1, matched: 2 }),
    ]);
    renderFlow();
    await runningStep();

    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    expect(screen.getByText('the settings hub')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Import library' }));

    expect(pathname()).toBe('/import');
    expect(await runningStep()).toBeDefined();
    expect(screen.getByText('1 of 2 imported')).toBeDefined();
  });
});

/** _Cancel import_: the cancel is sent, and the run leaves the screen. */
describe('ImportFlow — Cancel import', () => {
  it('sends the cancel and takes the run off the screen', async () => {
    serve([
      makeImportRun({ phase: 'importing', total: 2, done: 1, matched: 2 }),
    ]);
    renderFlow();
    await runningStep();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel import' }));

    await waitFor(() =>
      expect(screen.queryByText('Importing movies…')).toBeNull()
    );
    expect(
      fetchMock.mock.calls.filter(([i, n]) => isCancel(i, n))
    ).toHaveLength(1);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel import' })).toBeNull();
  });

  it('does not bring the cancelled run back on a later poll', async () => {
    serve([
      makeImportRun({ phase: 'importing', total: 2, done: 1, matched: 2 }),
    ]);
    renderFlow();
    await runningStep();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel import' }));
    await waitFor(() =>
      expect(screen.queryByText('Importing movies…')).toBeNull()
    );
    const settled = reads().length;
    await new Promise((resolve) => setTimeout(resolve, 1200));

    expect(reads()).toHaveLength(settled);
    expect(screen.queryByText('Importing movies…')).toBeNull();
  });
});

describe('ImportFlow — reaching review', () => {
  it('shows All done once the polling sees the run in review', async () => {
    serve([
      makeImportRun({ phase: 'importing', total: 2, done: 1, matched: 2 }),
      makeImportRun({
        phase: 'review',
        found: 2,
        total: 2,
        done: 2,
        matched: 2,
      }),
    ]);
    renderFlow();

    expect(
      await screen.findByText('✓ All done', undefined, POLLING)
    ).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Finish and go to library' })
    ).toBeDefined();
    expect(screen.queryByText('Importing movies…')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel import' })).toBeNull();
  });

  it('lands on the browse home from Finish', async () => {
    serve([
      makeImportRun({
        phase: 'review',
        found: 2,
        total: 2,
        done: 2,
        matched: 2,
      }),
    ]);
    renderFlow();
    await screen.findByText('✓ All done', undefined, POLLING);

    fireEvent.click(
      screen.getByRole('button', { name: 'Finish and go to library' })
    );

    // A navigation to `/`, not a history step: the films are on the shelf and
    // the home is where the maintainer sees that it worked.
    expect(pathname()).toBe('/');
    expect(screen.getByText('the browse home')).toBeDefined();
  });

  // #327: a run in review stayed the **Current run** after Finish, so the next
  // visit to `/import` — from either entry — re-attached to a finished review.
  it('lets the run go on Finish, so the next visit does not find it', async () => {
    serve([
      makeImportRun({
        phase: 'review',
        found: 2,
        total: 2,
        done: 2,
        matched: 2,
      }),
    ]);
    renderFlow();
    await screen.findByText('✓ All done', undefined, POLLING);

    fireEvent.click(
      screen.getByRole('button', { name: 'Finish and go to library' })
    );

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(([i, n]) => isCancel(i, n))
      ).toHaveLength(1)
    );
  });

  it('still lands on the browse home when the let-go fails', async () => {
    serve([
      makeImportRun({
        phase: 'review',
        found: 2,
        total: 2,
        done: 2,
        matched: 2,
      }),
    ]);
    renderFlow();
    await screen.findByText('✓ All done', undefined, POLLING);
    const served = fetchMock.getMockImplementation();
    if (served === undefined) {
      throw new Error(
        'serve([makeImportRun()]) left no implementation to wrap'
      );
    }
    fetchMock.mockImplementation((input, init) =>
      isCancel(input, init)
        ? Promise.reject(new TypeError('Failed to fetch'))
        : served(input, init)
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Finish and go to library' })
    );

    expect(pathname()).toBe('/');
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(([i, n]) => isCancel(i, n))
      ).toHaveLength(1)
    );
    expect(screen.getByText('the browse home')).toBeDefined();
  });
});

/** The problems a review arrives with, in these tests. */
const PROBLEMS: ImportProblem[] = [
  {
    id: 'p1',
    kind: 'no-row',
    title: 'Ironwood (2018)',
    reason: "Folder isn't in the spreadsheet.",
  },
  {
    id: 'p2',
    kind: 'no-folder',
    title: 'The Lantern Keeper',
    reason: 'No folder found matching this spreadsheet row.',
  },
];

/** A run already in review with `problems`, for the screen to attach to. */
const reviewOf = (problems: ImportProblem[], matched = 2): ImportRun =>
  makeImportRun({
    phase: 'review',
    found: 4,
    total: matched,
    done: matched,
    matched,
    problems,
  });

/** A tile is its label's parent; the number is the one other thing in it. */
const tileNumber = (label: RegExp): string =>
  within(screen.getByText(label).parentElement as HTMLElement).getByText(
    /^[\d,]+$/
  ).textContent ?? '';

const ATTENTION = /need your\s*attention/;
const MATCHED = /matched confidently\s*and imported/;

/** The row a problem's title is in: the text block's parent. */
const rowOf = (title: string): HTMLElement =>
  screen.getByText(title).parentElement?.parentElement as HTMLElement;

/** The DELETEs sent so far, by url. */
const dismissals = () =>
  fetchMock.mock.calls
    .filter(([input, init]) => isDismiss(input, init))
    .map(([input]) => String(input));

/** Arrive on a run already in review, and wait for its list. */
async function arriveInReview(
  problems: ImportProblem[] = PROBLEMS,
  options: {
    dismiss?: () => Response;
    pick?: () => Response;
    importAs?: () => Response;
  } = {}
) {
  serve([reviewOf(problems)], {
    ...options,
  });
  renderFlow();
  await screen.findByText(ATTENTION);
}

describe('ImportFlow — the review of problems', () => {
  it('shows the two tiles and the list once the polling sees the run in review', async () => {
    serve([
      makeImportRun({ phase: 'importing', total: 2, done: 1, matched: 2 }),
      reviewOf(PROBLEMS),
    ]);
    renderFlow();

    expect(
      await screen.findByText(ATTENTION, undefined, POLLING)
    ).toBeDefined();
    expect(tileNumber(MATCHED)).toBe('2');
    expect(tileNumber(ATTENTION)).toBe('2');
    expect(screen.getByText('Needs attention')).toBeDefined();
    expect(screen.getByText('Ironwood (2018)')).toBeDefined();
    expect(screen.getByText('The Lantern Keeper')).toBeDefined();
    expect(screen.queryByText('✓ All done')).toBeNull();
    expect(screen.queryByText('Importing movies…')).toBeNull();
  });

  it('sends the DELETE on Skip, drops the row and counts the tile down', async () => {
    await arriveInReview();

    fireEvent.click(
      within(rowOf('The Lantern Keeper')).getByRole('button', { name: 'Skip' })
    );

    await waitFor(() =>
      expect(screen.queryByText('The Lantern Keeper')).toBeNull()
    );
    expect(dismissals()).toEqual(['/api/import/current/problems/p2']);
    expect(screen.getByText('Ironwood (2018)')).toBeDefined();
    expect(tileNumber(ATTENTION)).toBe('1');
    expect(tileNumber(MATCHED)).toBe('2');
  });

  it('imports nothing for a Skip', async () => {
    await arriveInReview();

    fireEvent.click(
      within(rowOf('The Lantern Keeper')).getByRole('button', { name: 'Skip' })
    );
    await waitFor(() =>
      expect(screen.queryByText('The Lantern Keeper')).toBeNull()
    );

    const requests = fetchMock.mock.calls.map(
      ([input, init]) =>
        `${(init?.method ?? 'GET').toUpperCase()} ${String(input)}`
    );
    expect(requests.filter((request) => /\/api\/movies/.test(request))).toEqual(
      []
    );
    expect(requests.filter((request) => request.startsWith('POST'))).toEqual(
      []
    );
  });

  it('drops the row on a 404 just the same — a problem already gone is gone', async () => {
    await arriveInReview(PROBLEMS, {
      dismiss: () => notFoundResponse('No such problem'),
    });

    fireEvent.click(
      within(rowOf('Ironwood (2018)')).getByRole('button', { name: 'Skip' })
    );

    await waitFor(() =>
      expect(screen.queryByText('Ironwood (2018)')).toBeNull()
    );
    expect(dismissals()).toEqual(['/api/import/current/problems/p1']);
    expect(tileNumber(ATTENTION)).toBe('1');
  });

  it('keeps the row when the Skip could not be made', async () => {
    await arriveInReview(PROBLEMS, { dismiss: () => serverErrorResponse() });

    fireEvent.click(
      within(rowOf('Ironwood (2018)')).getByRole('button', { name: 'Skip' })
    );

    await waitFor(() => expect(dismissals()).toHaveLength(1));
    expect(screen.getByText('Ironwood (2018)')).toBeDefined();
    expect(tileNumber(ATTENTION)).toBe('2');
  });

  it('shows All done once the last row is skipped, with Finish still there', async () => {
    await arriveInReview([PROBLEMS[0]]);
    expect(screen.queryByText('✓ All done')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

    expect(await screen.findByText('✓ All done')).toBeDefined();
    expect(
      screen.getByText('Every flagged movie has been handled.')
    ).toBeDefined();
    expect(screen.queryByText('Needs attention')).toBeNull();
    expect(tileNumber(ATTENTION)).toBe('0');
    expect(
      screen.getByRole('button', { name: 'Finish and go to library' })
    ).toBeDefined();
  });

  it('lands on the form in import context from Resolve', async () => {
    await arriveInReview();

    fireEvent.click(
      within(rowOf('The Lantern Keeper')).getByRole('link', { name: 'Resolve' })
    );

    expect(url()).toBe('/add?problem=p2');
    expect(screen.getByText('the add form')).toBeDefined();
  });

  it('lands on the browse home from Finish while problems remain', async () => {
    await arriveInReview();

    fireEvent.click(
      screen.getByRole('button', { name: 'Finish and go to library' })
    );

    expect(pathname()).toBe('/');
    expect(screen.getByText('the browse home')).toBeDefined();
  });

  it('reaches review with zeros and the card for a run over an empty library folder', async () => {
    serve([reviewOf([], 0)]);
    renderFlow();

    expect(
      await screen.findByText('✓ All done', undefined, POLLING)
    ).toBeDefined();
    expect(tileNumber(MATCHED)).toBe('0');
    expect(tileNumber(ATTENTION)).toBe('0');
    expect(screen.queryByText('Needs attention')).toBeNull();
  });
});

// --- 13 — Bulk import, Phase 7: a poll that fails (issue #133) ----------------

/**
 * Story 100: the server gone for a moment never blanks the console. The
 * running step stays on screen through a poll that answers `500` and one
 * that cannot be made at all, showing the last snapshot it had; the polling
 * goes on; and the first poll that answers again refreshes the step.
 */
describe('ImportFlow — a poll that fails', () => {
  const failNextRead = (answer: () => Promise<Response>) => {
    fetchMock.mockImplementationOnce(answer);
  };

  it('keeps the running step on screen, showing the last snapshot', async () => {
    serve([
      makeImportRun({ phase: 'importing', total: 4, done: 1, matched: 4 }),
      makeImportRun({ phase: 'importing', total: 4, done: 2, matched: 4 }),
    ]);
    renderFlow();
    expect(
      await screen.findByText('1 of 4 imported', undefined, POLLING)
    ).toBeDefined();
    const seen = reads().length;

    failNextRead(() => Promise.resolve(serverErrorResponse()));
    failNextRead(() => Promise.reject(new TypeError('Failed to fetch')));
    await waitFor(
      () => expect(reads().length).toBeGreaterThanOrEqual(seen + 2),
      POLLING
    );

    expect(screen.getByText('Importing movies…')).toBeDefined();
    expect(screen.getByText('1 of 4 imported')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Cancel import' })).toBeDefined();
  });

  it('refreshes the step from the first poll that answers again', async () => {
    serve([
      makeImportRun({ phase: 'importing', total: 4, done: 1, matched: 4 }),
      makeImportRun({ phase: 'importing', total: 4, done: 3, matched: 4 }),
    ]);
    renderFlow();
    expect(
      await screen.findByText('1 of 4 imported', undefined, POLLING)
    ).toBeDefined();

    failNextRead(() => Promise.reject(new TypeError('Failed to fetch')));

    expect(
      await screen.findByText('3 of 4 imported', undefined, POLLING)
    ).toBeDefined();
    expect(screen.getByText('Importing movies…')).toBeDefined();
  });
});

/**
 * 20 — Back navigation, Phase 3: "the Import steps" (issue #173).
 *
 * Back on Import stops pushing `/settings` and becomes the app's one **Back
 * rule** — a **History step**, with Settings as the **Landing** for an Import
 * nothing opened. _Finish_ is untouched: it stays a push to `/`, the **Fresh
 * home** that puts the films the run just added on their shelves.
 *
 * The header's existing test above landed on `/settings` and was right about
 * it — and would have been right about it whichever way the screen got there.
 * Which is why these tests read `navigationType` and press Back **twice**: the
 * duplicate `/settings` entry the push left behind is only visible on the
 * second press, when the maintainer walks back into Import instead of out to
 * the library.
 *
 * Nothing here goes near the **Run hook**. A Back mid-run leaves the run where
 * it is — it is the server's **Current run**, re-attached on the next visit —
 * so the one thing to assert about it is the request that must *not* be made.
 *
 * That Finish is the one push left is carried by the presses, not by reading
 * the file: Back is a `POP` and a second Back reaches the library, and Finish
 * is a `PUSH` onto `/`. That no file but the hook steps through history at all
 * is the hook suite's guard.
 */
describe('ImportFlow — leaving is a history step', () => {
  /** The cancels sent so far — the run's life, asserted by its absence. */
  const cancels = () => fetchMock.mock.calls.filter(([i, n]) => isCancel(i, n));

  const pressBack = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

  it('steps back onto Settings rather than pushing a second entry for it', () => {
    serve([makeImportRun()]);
    renderFlow();

    pressBack();

    expect(pathname()).toBe('/settings');
    expect(navigationType()).toBe('POP');
  });

  it('lands on the browse home when Back is pressed again, not back on Import', async () => {
    // The journey reproduced in the browser on 2026-09-21: the gear, Import
    // from spreadsheet, Back, Back. The first press was always right, and the
    // second one walked into the duplicate entry the first had left behind.
    serve([makeImportRun()]);
    renderFlow(['/', '/settings']);
    fireEvent.click(screen.getByRole('button', { name: 'Import library' }));
    await runningStep('Scanning your library…');

    pressBack();
    expect(pathname()).toBe('/settings');

    pressBack();

    expect(pathname()).toBe('/');
    expect(screen.getByText('the browse home')).toBeDefined();
  });

  it('pushes Settings for an Import opened by deep link, so Settings has a Back of its own', async () => {
    // Nothing behind Import — a reload, or the URL opened cold. The **Landing**
    // is pushed rather than stepped onto, and pushed rather than replaced, so
    // the hub it lands on is not left with a dead button.
    //
    // The one journey the push already got right, and so the one test here that
    // is green before the change: with no history behind it the **Back rule**
    // pushes the landing too, which is the same navigation by accident. It is
    // written as a guard — a step taken here, or a `replace`, would strand the
    // maintainer, and nothing else in this file would notice.
    serve([makeImportRun()]);
    renderFlow(['/import']);
    await runningStep('Scanning your library…');

    pressBack();

    expect(pathname()).toBe('/settings');
    expect(navigationType()).toBe('PUSH');
  });

  it('leaves a running import exactly where it is, sending no cancel', async () => {
    // Back is not _Cancel import_. The run belongs to the server, and the next
    // visit re-attaches to it — which is why this slice never touches the
    // **Run hook**, and why the assertion is a request that was not made.
    serve([
      makeImportRun({ phase: 'importing', total: 2, done: 1, matched: 2 }),
    ]);
    renderFlow();
    await runningStep();

    pressBack();

    expect(pathname()).toBe('/settings');
    expect(navigationType()).toBe('POP');
    expect(cancels()).toHaveLength(0);
  });

  it('finds the same run still going on the way back in', async () => {
    // The other half of the same promise: the **Current run** is the server's,
    // so a step out and a fresh push back in draws the running step again,
    // exactly as the push did. `useImportRun` is unedited by this slice and
    // this is what says so from the outside.
    serve([
      makeImportRun({ phase: 'importing', total: 2, done: 1, matched: 2 }),
    ]);
    renderFlow();
    await runningStep();

    pressBack();
    fireEvent.click(screen.getByRole('button', { name: 'Import library' }));

    expect(pathname()).toBe('/import');
    expect(await runningStep()).toBeDefined();
    expect(screen.getByText('1 of 2 imported')).toBeDefined();
    expect(cancels()).toHaveLength(0);
  });

  it('keeps Finish a push onto a fresh browse home', async () => {
    // The **Fresh home**, untouched: a new entry at the top of an unfiltered
    // library, where the films the run just added are on their shelves. A step
    // here would land on whatever shelf the maintainer left, which is the one
    // thing Finish is not.
    serve([
      makeImportRun({
        phase: 'review',
        found: 2,
        total: 2,
        done: 2,
        matched: 2,
      }),
    ]);
    renderFlow();
    await screen.findByText('✓ All done', undefined, POLLING);

    fireEvent.click(
      screen.getByRole('button', { name: 'Finish and go to library' })
    );

    expect(pathname()).toBe('/');
    expect(navigationType()).toBe('PUSH');
  });
});

/**
 * 40 — Import review, Phase 3: "Sheet differences" (issue #333).
 *
 * A `differs` row in the review: _Apply choices_ posts the choices to the
 * Problem's apply route, and the row goes once the route answers; the run is
 * not polled for it.
 */
describe('ImportFlow — Apply choices on a differs row', () => {
  const DIFFERS: ImportProblem = {
    id: 'p9',
    kind: 'differs',
    title: 'Die Hard',
    reason:
      'The spreadsheet has different values for fields you already filled in.',
    movieId: 'm1',
    differences: [
      {
        field: 'director',
        label: 'Director',
        mine: 'Renny Harlin',
        sheet: 'John McTiernan',
      },
    ],
  };

  it('posts the choices, drops the row and counts the tile down', async () => {
    await arriveInReview([DIFFERS, ...PROBLEMS]);
    expect(tileNumber(ATTENTION)).toBe('3');

    fireEvent.click(screen.getByRole('button', { name: 'Apply choices' }));

    await waitFor(() => expect(screen.queryByText('Die Hard')).toBeNull());
    const sent = fetchMock.mock.calls.filter(([input, init]) =>
      isApply(input, init)
    );
    expect(sent.map(([input]) => String(input))).toEqual([
      '/api/import/current/problems/p9/apply',
    ]);
    expect(JSON.parse(String(sent[0][1]?.body))).toEqual({
      choices: { director: 'sheet' },
    });
    expect(tileNumber(ATTENTION)).toBe('2');
    expect(dismissals()).toEqual([]);
  });
});

/**
 * 40 — Import review, Phase 4: "the Folder picker" (issue #334).
 *
 * An `ambiguous` row in the review: a press on a **Candidate folder** posts
 * the folder to the Problem's pick route. On a `204` the row goes; on a `200`
 * it is redrawn in place as that folder's `no-video` Problem, whose _Resolve_
 * opens the form; on a `404` it goes all the same. The run is not polled for
 * any of it.
 */
describe('ImportFlow — the Folder picker on an ambiguous row', () => {
  const AMBIGUOUS: ImportProblem = {
    id: 'p7',
    kind: 'ambiguous',
    title: 'Die Hard',
    reason: 'Two folders look like plausible matches. Pick one.',
    candidates: [
      {
        path: 'D:/Films/Die.Hard.1988.1080p',
        name: 'Die.Hard.1988.1080p',
        videos: 1,
      },
      { path: 'D:/Films/Die Hard (1988)', name: 'Die Hard (1988)', videos: 2 },
    ],
  };

  const pressCard = (name: string) => {
    const card = screen.getByText(name).closest('button');
    if (card === null) {
      throw new Error(`no card for ${name}`);
    }
    fireEvent.click(card);
  };

  const picks = () =>
    fetchMock.mock.calls.filter(([input, init]) => isPick(input, init));

  it('posts the folder, drops the row and counts the tile down', async () => {
    await arriveInReview([AMBIGUOUS, ...PROBLEMS]);
    expect(tileNumber(ATTENTION)).toBe('3');
    const before = reads().length;

    pressCard('Die.Hard.1988.1080p');

    await waitFor(() => expect(screen.queryByText('Die Hard')).toBeNull());
    expect(picks().map(([input]) => String(input))).toEqual([
      '/api/import/current/problems/p7/pick',
    ]);
    expect(JSON.parse(String(picks()[0][1]?.body))).toEqual({
      folder: 'D:/Films/Die.Hard.1988.1080p',
    });
    expect(tileNumber(ATTENTION)).toBe('2');
    expect(dismissals()).toEqual([]);
    expect(reads()).toHaveLength(before);
  });

  it('redraws the row as the folder’s no-video Problem on a 200, its Resolve kept', async () => {
    const redrawn: ImportProblem = {
      id: 'p7',
      kind: 'no-video',
      title: 'Die Hard',
      reason: 'Two videos. Pick the film.',
    };
    await arriveInReview([AMBIGUOUS, ...PROBLEMS], {
      pick: () => okResponse(redrawn),
    });

    pressCard('Die Hard (1988)');

    expect(await screen.findByText('Two videos. Pick the film.')).toBeDefined();
    expect(screen.queryByText('Die.Hard.1988.1080p')).toBeNull();
    expect(tileNumber(ATTENTION)).toBe('3');
    const resolve = within(rowOf('Die Hard')).getByRole('link', {
      name: 'Resolve',
    });
    expect(resolve.getAttribute('href')).toContain('problem=p7');
  });

  it('drops the row on a 404 — a row already gone', async () => {
    await arriveInReview([AMBIGUOUS, ...PROBLEMS], {
      pick: () => notFoundResponse('No such problem: p7'),
    });

    pressCard('Die.Hard.1988.1080p');

    await waitFor(() => expect(screen.queryByText('Die Hard')).toBeNull());
    expect(tileNumber(ATTENTION)).toBe('2');
  });
});

/**
 * 40 — Import review, Phase 4: "Import as on a no-row row" (issue #335).
 *
 * A `no-row` row in the review: _Import as “Ironwood (2018)”_ posts to the
 * Problem's import route. On a `204` the row goes; on a `404` — a row already
 * gone — it goes all the same. The run is not polled for any of it, and
 * nothing is dismissed.
 */
describe('ImportFlow — Import as on a no-row row', () => {
  const NO_ROW: ImportProblem = {
    id: 'p8',
    kind: 'no-row',
    title: 'Ironwood.2018.1080p',
    reason: "Folder isn't in the spreadsheet.",
    guess: 'Ironwood (2018)',
  };

  const imports = () =>
    fetchMock.mock.calls.filter(([input, init]) => isImportAs(input, init));

  const pressImportAs = () =>
    fireEvent.click(
      screen.getByRole('button', { name: 'Import as “Ironwood (2018)”' })
    );

  it('posts to the import route, drops the row and counts the tile down', async () => {
    await arriveInReview([NO_ROW, ...PROBLEMS]);
    expect(tileNumber(ATTENTION)).toBe('3');
    const before = reads().length;

    pressImportAs();

    await waitFor(() =>
      expect(screen.queryByText('Ironwood.2018.1080p')).toBeNull()
    );
    expect(imports().map(([input]) => String(input))).toEqual([
      '/api/import/current/problems/p8/import',
    ]);
    expect(tileNumber(ATTENTION)).toBe('2');
    expect(dismissals()).toEqual([]);
    expect(reads()).toHaveLength(before);
  });

  it('drops the row on a 404 — a row already gone', async () => {
    await arriveInReview([NO_ROW, ...PROBLEMS], {
      importAs: () => notFoundResponse('No such problem: p8'),
    });

    pressImportAs();

    await waitFor(() =>
      expect(screen.queryByText('Ironwood.2018.1080p')).toBeNull()
    );
    expect(tileNumber(ATTENTION)).toBe('2');
  });
});
