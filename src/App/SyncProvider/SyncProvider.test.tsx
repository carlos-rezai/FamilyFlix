import { StrictMode, useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';

import { SyncProvider } from './SyncProvider';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { useSync } from '@/App/useSync/useSync';
import { SyncRun } from '@/features/library-sync/SyncRun/SyncRun';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import {
  fakeSyncApi,
  type FakeSyncState,
} from '@/test-support/fakeSyncApi/fakeSyncApi';
import {
  LocationProbe,
  navigationType,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import {
  makeCurrentSync,
  makeFinishedSync,
} from '@/test-support/makeCurrentSync/makeCurrentSync';

/**
 * 94, Library sync, Phase 4 (issue #914).
 *
 * `SyncProvider` holds the **Current sync** above the routes, read through
 * `useSync`: read once as the app opens, polled only while a run is live, and
 * announced by one notice with _View_ when a run ends away from `/sync`. A run
 * watched to its end there raises none, and neither does one that had already
 * ended when the app opened.
 */

let api: ReturnType<typeof fakeSyncApi>;

function serve(initial: Partial<FakeSyncState>) {
  api = fakeSyncApi(initial);
  vi.stubGlobal('fetch', vi.fn(api.fetch));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-09-13T10:00:05.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** What the provider holds, as a consumer reads it, its start and cancel. */
function Consumer() {
  const { current, last, loading, start, cancel } = useSync();
  const [refusal, setRefusal] = useState('');
  return (
    <>
      <p data-testid="current">
        {loading ? 'loading' : (current?.phase ?? 'none')}
      </p>
      <p data-testid="last">{last?.id ?? 'none'}</p>
      <button
        type="button"
        onClick={() => void start({ source: 'folders' }).catch(() => undefined)}
      >
        start
      </button>
      <button
        type="button"
        onClick={() =>
          void start({ source: 'sheet', sheetPath: 'C:\\library.csv' }).catch(
            (refused: Error) => setRefusal(refused.message)
          )
        }
      >
        import
      </button>
      <p data-testid="refusal">{refusal}</p>
      <button type="button" onClick={() => void cancel()}>
        cancel
      </button>
    </>
  );
}

async function open(at: string, options?: { wrapper: typeof StrictMode }) {
  const view = render(
    <MemoryRouter initialEntries={[at]}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <SyncProvider>
            <Consumer />
            <Link to="/">go home</Link>
            <Link to="/sync">go to the sync</Link>
            <Routes>
              <Route path="/sync" element={<SyncRun />} />
              <Route path="*" element={null} />
            </Routes>
            <LocationProbe />
          </SyncProvider>
        </SnackbarProvider>
      </ThemeProvider>
    </MemoryRouter>,
    options
  );
  await advanceClock(0);
  return view;
}

const LIVE = makeCurrentSync({ done: 3, total: 12 });
/** Longer than any poll's interval, and shorter than a notice's life. */
const A_WHILE = 2_000;

const held = () => screen.getByTestId('current').textContent;
const views = () => screen.queryAllByRole('button', { name: 'View' });

/** The run ends on the server, and the client gets to hear of it. */
async function end(overrides: Parameters<typeof makeFinishedSync>[0] = {}) {
  api.state.current = makeFinishedSync(overrides);
  await advanceClock(A_WHILE);
}

describe('SyncProvider: reading the run', () => {
  it('knows nothing until the first read answers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => undefined))
    );

    await open('/');

    expect(held()).toBe('loading');
  });

  it('reads once as the app opens, and never polls with no run', async () => {
    serve({});

    await open('/');
    await advanceClock(60_000);

    expect(held()).toBe('none');
    expect(api.reads()).toBe(1);
  });

  it('never polls a run that has finished', async () => {
    serve({ current: makeFinishedSync() });

    await open('/');
    await advanceClock(60_000);

    expect(held()).toBe('finished');
    expect(api.reads()).toBe(1);
  });

  it('finds a run already going as the window opens, and follows it', async () => {
    serve({ current: LIVE });

    await open('/');
    expect(held()).toBe('first');
    await advanceClock(A_WHILE);

    expect(api.reads()).toBeGreaterThan(2);
  });

  it('stops polling once the run ends, and holds it as the last one', async () => {
    serve({ current: LIVE });
    await open('/');

    await end({ id: 'sync-1' });
    const reads = api.reads();
    await advanceClock(60_000);

    expect(held()).toBe('finished');
    expect(screen.getByTestId('last').textContent).toBe('sync-1');
    expect(api.reads()).toBe(reads);
  });

  it('polls from a start of its own', async () => {
    serve({ next: LIVE });
    await open('/');

    fireEvent.click(screen.getByRole('button', { name: 'start' }));
    await advanceClock(0);
    expect(held()).toBe('first');
    await advanceClock(A_WHILE);

    expect(api.starts()).toEqual([{ source: 'folders' }]);
    expect(api.reads()).toBeGreaterThan(2);
  });

  it('follows the run already going when a start is refused for it', async () => {
    serve({ refusal: { status: 409, error: 'A sync is already running.' } });
    await open('/');
    api.state.current = LIVE;

    fireEvent.click(screen.getByRole('button', { name: 'start' }));
    await advanceClock(0);

    expect(held()).toBe('first');
  });

  // Issue #924: a sync going on is not the import that was asked for.
  it('hands back the sentence when an import is refused for a sync', async () => {
    const error = 'A sync is running. Start the import when it finishes.';
    serve({ refusal: { status: 409, error } });
    await open('/');
    api.state.current = LIVE;

    fireEvent.click(screen.getByRole('button', { name: 'import' }));
    await advanceClock(0);

    expect(api.starts()).toEqual([
      { source: 'sheet', sheetPath: 'C:\\library.csv' },
    ]);
    expect(screen.getByTestId('refusal').textContent).toBe(error);
  });

  it('keeps following a run through a read that fails', async () => {
    serve({ current: LIVE });
    await open('/');
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
    );
    await advanceClock(A_WHILE);
    vi.stubGlobal('fetch', vi.fn(api.fetch));

    await end();

    expect(held()).toBe('finished');
  });

  it('stops polling when the window goes', async () => {
    serve({ current: LIVE });
    const { unmount } = await open('/');

    unmount();
    const reads = api.reads();
    await advanceClock(A_WHILE);

    expect(api.reads()).toBe(reads);
  });
});

describe('SyncProvider: a cancel', () => {
  const pressCancel = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'cancel' }));
    await advanceClock(0);
  };

  it('holds the cancelled run at once, the last one as it was, and says nothing', async () => {
    serve({ current: LIVE, last: makeFinishedSync({ id: 'yesterday' }) });
    await open('/');

    await pressCancel();

    expect(held()).toBe('cancelled');
    expect(screen.getByTestId('last').textContent).toBe('yesterday');
    const reads = api.reads();
    await advanceClock(A_WHILE);
    expect(api.reads()).toBe(reads);
    expect(views()).toHaveLength(0);
  });

  it('holds the run as finished when it ended before the cancel reached it', async () => {
    serve({ current: LIVE, last: makeFinishedSync({ id: 'yesterday' }) });
    await open('/sync');
    api.state.current = makeFinishedSync({ id: 'today' });

    await pressCancel();

    expect(held()).toBe('finished');
    expect(screen.getByTestId('last').textContent).toBe('today');
  });
});

describe('SyncProvider: the notice', () => {
  it.each([
    [4, '4 titles added.'],
    [1, '1 title added.'],
    [0, 'Everything is up to date.'],
  ])(
    'says what a run that added %i ended with, away from its screen',
    async (added, message) => {
      serve({ current: LIVE });
      await open('/');

      await end({ added });

      expect(screen.getByText(message)).toBeDefined();
      expect(views()).toHaveLength(1);
    }
  );

  it.each([
    [{ added: 0, raised: 3 }, '3 need attention.'],
    [{ added: 0, raised: 1 }, '1 needs attention.'],
    [{ added: 4, raised: 1 }, '4 titles added. 1 needs attention.'],
  ])('says what is left to settle: %j', async (run, message) => {
    serve({ current: LIVE });
    await open('/');

    await end(run);

    expect(screen.getByText(message)).toBeDefined();
  });

  it('is taken back once the run is opened another way', async () => {
    serve({ current: LIVE });
    await open('/');
    await end();

    fireEvent.click(screen.getByRole('link', { name: 'go to the sync' }));
    await advanceClock(1_000);

    expect(views()).toHaveLength(0);
  });

  it('raises one in Settings too', async () => {
    serve({ current: LIVE });
    await open('/settings');

    await end();

    expect(views()).toHaveLength(1);
  });

  it('is raised once, however long the app stays open', async () => {
    serve({ current: LIVE });
    await open('/', { wrapper: StrictMode });

    await end();
    await advanceClock(60_000);

    expect(views()).toHaveLength(1);
  });

  it('goes to the run from View, and is gone', async () => {
    serve({ current: LIVE });
    await open('/');
    await end();

    fireEvent.click(views()[0]);
    await advanceClock(1_000);

    expect(pathname()).toBe('/sync');
    expect(views()).toHaveLength(0);
  });

  it('leaves Settings once in the history, so Done steps back onto it', async () => {
    serve({ current: LIVE });
    await open('/settings');
    await end({ added: 1, raised: 0, problems: [] });

    fireEvent.click(views()[0]);
    await advanceClock(0);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await advanceClock(0);

    expect(pathname()).toBe('/settings');
    expect(navigationType()).toBe('POP');
  });

  it('is not raised for a run watched to its end, nor on leaving after', async () => {
    serve({ current: LIVE });
    await open('/sync');

    await end();
    expect(views()).toHaveLength(0);
    fireEvent.click(screen.getByRole('link', { name: 'go home' }));
    await advanceClock(A_WHILE);

    expect(views()).toHaveLength(0);
  });

  it('is raised for a run left while it was going', async () => {
    serve({ current: LIVE });
    await open('/sync');
    fireEvent.click(screen.getByRole('link', { name: 'go home' }));

    await end();

    expect(views()).toHaveLength(1);
  });

  it('is not raised for a run come back to before its end', async () => {
    serve({ current: LIVE });
    await open('/');
    fireEvent.click(screen.getByRole('link', { name: 'go to the sync' }));

    await end();

    expect(views()).toHaveLength(0);
  });

  it('is not raised for a run that had ended before the window opened', async () => {
    serve({ current: makeFinishedSync({ added: 4 }) });

    await open('/');
    await advanceClock(A_WHILE);

    expect(held()).toBe('finished');
    expect(views()).toHaveLength(0);
  });
});
