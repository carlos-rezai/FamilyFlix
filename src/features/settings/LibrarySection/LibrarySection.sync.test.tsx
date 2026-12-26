import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { LibrarySection } from './LibrarySection';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { SyncProvider } from '@/App/SyncProvider/SyncProvider';
import { theme } from '@/styles/theme';
import {
  fakeSyncApi,
  type FakeSyncState,
} from '@/test-support/fakeSyncApi/fakeSyncApi';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import {
  makeCurrentSync,
  makeFinishedSync,
} from '@/test-support/makeCurrentSync/makeCurrentSync';
import { makeLibraryFolder } from '@/test-support/makeLibraryFolder/makeLibraryFolder';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import type { LibraryFolderView, SyncProblem } from '@/types';

/**
 * 94, Library sync, Phase 4 (issue #914): the Library section's one _Sync
 * library_ button. A press starts a sync, with nothing to choose, and opens
 * its screen; with one already going it only opens it; a start that is refused
 * says why, as an alert, and goes nowhere.
 */

let api: ReturnType<typeof fakeSyncApi>;

afterEach(() => {
  vi.unstubAllGlobals();
});

interface Around {
  folders?: LibraryFolderView[];
  /** What TMDB can be asked for: the enrichment's summary. */
  tmdb?: { keySet: boolean; online: boolean };
}

function open(
  initial: Partial<FakeSyncState>,
  gate?: Promise<void>,
  {
    folders = [{ ...makeLibraryFolder(), leftOut: 0 }],
    tmdb = { keySet: true, online: true },
  }: Around = {}
) {
  api = fakeSyncApi(initial, {
    '/api/library-folders': folders,
    '/api/enrichment': tmdb,
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (...args: Parameters<typeof api.fetch>) => {
      const answer = await api.fetch(...args);
      await gate;
      return answer;
    })
  );
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <SyncProvider>
            <Routes>
              <Route path="/settings" element={<LibrarySection />} />
              <Route path="/sync" element={<p>the run</p>} />
            </Routes>
            <LocationProbe />
          </SyncProvider>
        </SnackbarProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const button = () => screen.getByRole('button', { name: 'Sync library' });
/** The button once the folders are read, which is when it can be pressed. */
const ready = async () => {
  await waitFor(() => expect(button().matches(':disabled')).toBe(false));
  return button();
};

describe('LibrarySection: Sync library', () => {
  it('starts a sync of the folders and opens its screen', async () => {
    open({ next: makeCurrentSync() });

    await userEvent.click(await ready());

    expect(await screen.findByText('the run')).toBeDefined();
    expect(pathname()).toBe('/sync');
    expect(api.starts()).toEqual([{ source: 'folders' }]);
  });

  it('is reached and pressed by keyboard, with the focus ring', async () => {
    open({ next: makeCurrentSync() });
    await ready();

    while (document.activeElement !== button()) {
      await userEvent.tab();
      // Tabbed past the last control: the button was never reached.
      expect(document.activeElement).not.toBe(document.body);
    }
    expect(
      resolvedStyle(button(), { focusVisible: true })['box-shadow']
    ).toContain('0 0 0 3px');
    await userEvent.keyboard('{Enter}');

    expect(await screen.findByText('the run')).toBeDefined();
  });

  it('opens a run already going, starting no other', async () => {
    open({ current: makeCurrentSync({ done: 3, total: 12 }) });

    await userEvent.click(
      await screen.findByRole('button', { name: 'View progress' })
    );

    expect(await screen.findByText('the run')).toBeDefined();
    expect(api.starts()).toEqual([]);
  });

  it.each([
    [409, 'An import is already running.'],
    [400, 'Add a library folder first.'],
  ])('says why a start was refused with %i', async (status, error) => {
    open({ refusal: { status, error } });

    await userEvent.click(await ready());

    expect((await screen.findByRole('alert')).textContent).toBe(error);
    expect(pathname()).toBe('/settings');
  });
});

/**
 * 94, Library sync, Phase 8 (issue #919): the status line under the button,
 * from the prototype's `statusText`: when the last sync was, or what a live
 * one is at, and how many **Problems** wait, which opens the review.
 */
describe('LibrarySection: when the last sync was', () => {
  const problem = (id: string): SyncProblem => ({
    id,
    kind: 'loose',
    title: `${id}.mkv`,
    reason: 'This video is loose.',
  });
  const LEFT = [problem('Heat'), problem('Ronin')];
  const LINE = /not synced yet|last synced|checking folders|fetching details/i;
  const ago = (days: number) => {
    const then = new Date();
    then.setDate(then.getDate() - days);
    return then.toISOString();
  };

  it.each<[string, Partial<FakeSyncState>]>([
    ['Not synced yet', {}],
    [
      'Last synced just now',
      { last: makeFinishedSync({ finishedAt: ago(0), problems: [] }) },
    ],
    [
      'Last synced yesterday',
      { last: makeFinishedSync({ finishedAt: ago(1), problems: [] }) },
    ],
    [
      'Checking folders…',
      {
        current: makeCurrentSync(),
        last: makeFinishedSync({ problems: LEFT }),
      },
    ],
    [
      'Fetching details…',
      {
        current: makeCurrentSync({ phase: 'second' }),
        last: makeFinishedSync({ problems: LEFT }),
      },
    ],
  ])('says “%s” politely, with nothing to settle', async (words, state) => {
    open(state);

    const line = await screen.findByText(words);

    expect(line.closest('[aria-live="polite"]')).not.toBeNull();
    // A live run's review is not to be opened, so its count is not drawn.
    expect(
      screen.queryByRole('button', { name: /needs? attention/ })
    ).toBeNull();
    const still = resolvedStyle(line, { reducedMotion: true });
    expect(still['animation'] ?? 'none').toBe('none');
    expect(still['visibility'] ?? 'visible').toBe('visible');
  });

  it.each([
    ['2 need attention', LEFT],
    ['1 needs attention', LEFT.slice(1)],
  ])('opens the review from “%s”, by keyboard', async (name, problems) => {
    open({ last: makeFinishedSync({ raised: 5, problems }) });

    const count = await screen.findByRole('button', { name });
    while (document.activeElement !== count) {
      await userEvent.tab();
      expect(document.activeElement).not.toBe(document.body);
    }
    expect(
      resolvedStyle(count, { focusVisible: true })['box-shadow']
    ).toContain('0 0 0 3px');
    await userEvent.keyboard('{Enter}');

    expect(await screen.findByText('the run')).toBeDefined();
    expect(pathname()).toBe('/sync');
  });

  it('draws no line until the first read answers', async () => {
    let answer: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      answer = resolve;
    });
    open({}, gate);

    await vi.waitFor(() => expect(api.reads()).toBe(1));
    expect(screen.queryByText(LINE)).toBeNull();
    answer();

    expect(await screen.findByText('Not synced yet')).toBeDefined();
  });
});

/**
 * 94, Library sync, Phase 10 (issue #921): the **Sync card** whole: its bar,
 * line and _Cancel_ while a run is live, and why it can't start, or what it
 * will skip, before one.
 */
describe('LibrarySection: the Sync card', () => {
  const away = (id: string) => ({
    ...makeLibraryFolder({ id, path: `D:/${id}`, reachable: false }),
    leftOut: 0,
  });

  it.each([
    [
      makeCurrentSync({ done: 121, total: 304 }),
      '40',
      /^Checked 121 of 304 videos$/,
    ],
    [
      makeCurrentSync({ phase: 'second', done: 2, total: 4 }),
      '50',
      /^Details for 2 of 4 (new )?titles$/,
    ],
  ])('shows the bar and the line while it runs', async (run, now, line) => {
    open({ current: run });

    const bar = await screen.findByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe(now);
    expect(screen.getByText(line)).toBeDefined();
  });

  it('draws no line until the videos are counted', async () => {
    open({ current: makeCurrentSync() });

    const bar = await screen.findByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
    expect(screen.queryByText(/^Checked /)).toBeNull();
  });

  it('is cancelled from the card by keyboard, staying on Settings', async () => {
    open({ current: makeCurrentSync({ done: 3, total: 12 }) });

    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    cancel.focus();
    expect(
      resolvedStyle(cancel, { focusVisible: true })['box-shadow']
    ).toContain('0 0 0 3px');
    await userEvent.keyboard('{Enter}');

    await ready();
    expect(api.state.current?.phase).toBe('cancelled');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(pathname()).toBe('/settings');
  });

  it.each([
    [
      { keySet: false, online: true },
      'No TMDB key, so new titles are added without details.',
    ],
    [
      { keySet: true, online: false },
      'You’re offline, so new titles are added without details.',
    ],
  ])('says beforehand that details will be skipped', async (tmdb, words) => {
    open({}, undefined, { tmdb });

    expect(await screen.findByText(words)).toBeDefined();
    await ready();
  });

  it.each([
    [[], 'Add a folder to start.'],
    [[away('a')], 'Your folder can’t be reached right now.'],
    [[away('a'), away('b')], 'None of your folders can be reached right now.'],
  ])('is disabled with nothing to read, saying why', async (folders, words) => {
    open({}, undefined, { folders });

    expect(await screen.findByText(words)).toBeDefined();
    expect(button().matches(':disabled')).toBe(true);
  });
});
