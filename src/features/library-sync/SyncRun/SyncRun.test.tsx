import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { SyncRun } from './SyncRun';
import { SyncStatus } from '../SyncStatus/SyncStatus';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { SyncProvider } from '@/App/SyncProvider/SyncProvider';
import { GlobalStyle } from '@/styles/GlobalStyle';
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
import { makeCandidate } from '@/test-support/makeCandidate/makeCandidate';
import type { ImportProblem, ProblemKind, SyncProblem } from '@/types';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { visibleLabel } from '@/test-support/visibleLabel/visibleLabel';

/**
 * 94, Library sync, Phase 4 (issue #914).
 *
 * `/sync`'s screen, from `feat.SyncRun.dc.html`: the **Current sync** in its
 * running and done faces, read off `useSync`. Running: the real count and bar
 * once the videos are counted, the folder being read and the time elapsed.
 * Done: what was added, how many folders were checked, and any that couldn't
 * be reached. With no run it draws the **Last sync**, and with neither it goes
 * to Settings.
 *
 * Phase 5 (issue #915): the step line and the second stage, and the quiet note
 * saying why details are, or were, skipped, with _Add a key_ once it is over.
 *
 * Phase 6 (issue #916): the review face, over a run that raised **Problems**:
 * two tiles, the quiet notes, then _Needs attention_ with _In your folders_.
 * Issue #917: _Resolve_ on the kinds the **Movie form** settles; the way there
 * and back is `App.syncResolve.test`'s.
 * Phase 7 (issue #918): the second section, _Matches on TMDB_: a card for each
 * match of a `several`, and _Search by title_ on a `none`.
 * Phase 9 (issue #920): _Cancel_, and the cancelled face, in each stage's words.
 * Phase 12 (issue #924): the same screen for an Import from spreadsheet, in its
 * own words, with one section and no word of details.
 * Reduced motion stopping its loader is `GlobalStyle.test`'s one rule.
 */

let api: ReturnType<typeof fakeSyncApi>;

function serve(initial: Partial<FakeSyncState>) {
  api = fakeSyncApi(initial);
  vi.stubGlobal('fetch', vi.fn(api.fetch));
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date('2026-09-13T10:00:14.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function open(entries = ['/settings', '/sync']) {
  render(
    <MemoryRouter initialEntries={entries}>
      <ThemeProvider theme={theme}>
        <GlobalStyle />
        <SnackbarProvider>
          <SyncProvider>
            <Routes>
              <Route path="/" element={<p>the home</p>} />
              <Route
                path="/settings"
                element={
                  <>
                    <p>the settings</p>
                    <SyncStatus />
                  </>
                }
              />
              <Route path="/sync" element={<SyncRun />} />
            </Routes>
            <LocationProbe />
          </SyncProvider>
        </SnackbarProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
  await advanceClock(0);
}

const user = () =>
  userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });

const press = (name: string) =>
  user().click(screen.getByRole('button', { name }));

const bar = () => screen.getByRole('progressbar');
const statLine = () => screen.queryByText(/^Checked .* videos$/);

const COUNTED = makeCurrentSync({
  done: 1204,
  total: 4816,
  currentItem: 'E:\\Movies\\Harbor Lights (1998)',
  folderId: 'f1',
});

describe('SyncRun: running', () => {
  it('shows the videos checked, the bar, the folder being read and the time', async () => {
    serve({ current: COUNTED });

    await open();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Sync library' })
    ).toBeDefined();
    expect(screen.getByText('Checking your folders…')).toBeDefined();
    expect(statLine()?.textContent).toBe('Checked 1,204 of 4,816 videos');
    expect(bar().getAttribute('aria-valuenow')).toBe('25');
    expect(screen.getByText('E:\\Movies\\Harbor Lights (1998)')).toBeDefined();
    expect(screen.getByText('Elapsed 0:14')).toBeDefined();
  });

  it('shows no count until the videos are counted, and the folder still moves', async () => {
    serve({ current: makeCurrentSync({ currentItem: 'E:\\Movies' }) });
    await open();

    expect(statLine()).toBeNull();
    expect(bar().getAttribute('aria-valuenow')).toBe('0');
    api.state.current = makeCurrentSync({ currentItem: 'F:\\Kids' });
    await advanceClock(2_000);

    expect(screen.getByText('F:\\Kids')).toBeDefined();
    expect(statLine()).toBeNull();
    api.state.current = makeCurrentSync({ total: 60 });
    await advanceClock(2_000);

    expect(statLine()?.textContent).toBe('Checked 0 of 60 videos');
  });

  it('keeps the time going', async () => {
    serve({ current: COUNTED });
    await open();

    await advanceClock(60_000);

    expect(screen.getByText(/^Elapsed 1:1[4-6]$/)).toBeDefined();
  });

  it('says it can be left, beside its Cancel', async () => {
    serve({ current: COUNTED });

    await open();

    expect(
      screen.getByText('You can leave this screen. The sync keeps going.')
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDefined();
  });

  it('announces the count politely, from a region there before it', async () => {
    serve({ current: makeCurrentSync() });
    await open();
    const regions = Array.from(
      document.querySelectorAll('[aria-live="polite"]')
    );

    api.state.current = COUNTED;
    await advanceClock(2_000);

    const line = statLine();
    expect(line).not.toBeNull();
    expect(regions.some((region) => region.contains(line))).toBe(true);
  });

  it.each([
    ['Checking your folders…', makeCurrentSync({ currentItem: 'E:\\Movies' })],
    [
      'Fetching details…',
      makeCurrentSync({ phase: 'second', currentItem: 'E:\\Movies' }),
    ],
  ])('keeps nothing turning under reduced motion: %s', async (words, run) => {
    serve({ current: run });

    await open();

    const page = document.body.querySelectorAll('*');
    for (const element of Array.from(page)) {
      const style = resolvedStyle(element, { reducedMotion: true });
      const animated = (style['animation'] ?? 'none') !== 'none';
      const count = style['animation-iteration-count'] ?? '1';
      expect(animated && !count.startsWith('1')).toBe(false);
    }
    expect(screen.getByText(words)).toBeDefined();
    expect(screen.getByText('E:\\Movies')).toBeDefined();
  });

  it('turns into the result where it stands', async () => {
    serve({ current: COUNTED });
    await open();

    api.state.current = makeFinishedSync({ added: 4 });
    await advanceClock(2_000);

    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByText('4 titles added')).toBeDefined();
  });
});

const cancelledIn = (stage: 'first' | 'second') =>
  makeCurrentSync({ phase: 'cancelled', cancelledIn: stage });

/** The face's own way back, after the header's of the same name. */
const backButton = () =>
  screen.getAllByRole('button', { name: 'Back to Settings' })[1];

/** The controls Tab reaches in turn, each wearing the focus ring. */
async function tabbed(
  keyboard: ReturnType<typeof user>,
  count: number
): Promise<(string | null)[]> {
  const reached: (string | null)[] = [];
  for (let step = 0; step < count; step += 1) {
    await keyboard.tab();
    const focused = document.activeElement as HTMLElement;
    reached.push(focused.getAttribute('aria-label') ?? focused.textContent);
    expect(
      resolvedStyle(focused, { focusVisible: true })['box-shadow']
    ).toContain('0 0 0 3px');
  }
  return reached;
}

describe('SyncRun: cancelled', () => {
  it.each([
    [
      'first',
      'The folders checked so far were kept. Press Sync library to start again.',
    ],
    [
      'second',
      'The new titles are in your library, some without their details. Fetch them from Manage library.',
    ],
  ] as const)(
    'stops the %s stage from Cancel, and says what was kept',
    async (phase, words) => {
      serve({ current: { ...COUNTED, phase } });
      await open();

      await press('Cancel');
      await advanceClock(0);

      const headline = screen.getByText('Sync cancelled');
      expect(headline.closest('[role="status"]')).not.toBeNull();
      expect(screen.getByText(words)).toBeDefined();
      expect(screen.queryByRole('progressbar')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
      expect(
        screen.getByRole('button', { name: 'Sync library' })
      ).toBeDefined();
    }
  );

  it('announces a cancel that was refused, the run still going', async () => {
    const error = 'Could not cancel the sync. Try again.';
    serve({ current: COUNTED, cancelRefusal: { status: 500, error } });
    await open();

    await press('Cancel');
    await advanceClock(0);

    expect(screen.getByRole('alert').textContent).toBe(error);
    expect(bar()).toBeDefined();
  });

  it('starts again from Sync library, where it stands', async () => {
    serve({ current: cancelledIn('first'), next: { ...COUNTED, id: 'next' } });
    await open();

    await press('Sync library');
    await advanceClock(1_000);

    expect(api.starts()).toEqual([{ source: 'folders' }]);
    expect(screen.queryByText('Sync cancelled')).toBeNull();
    expect(bar()).toBeDefined();
    expect(pathname()).toBe('/sync');
  });

  it('announces a start that was refused, the face staying', async () => {
    const error = 'Add a folder first.';
    serve({
      current: cancelledIn('first'),
      refusal: { status: 400, error },
    });
    await open();

    await press('Sync library');
    await advanceClock(1_000);

    expect(screen.getByRole('alert').textContent).toBe(error);
    expect(screen.getByText('Sync cancelled')).toBeDefined();
  });

  it('leaves the last review to be opened from Settings', async () => {
    serve({
      current: cancelledIn('second'),
      last: makeFinishedSync({ raised: 1, problems: [LOOSE] }),
    });
    await open();
    // Opened again before the next start, it is still the cancelled face.
    expect(screen.getByText('Sync cancelled')).toBeDefined();

    await user().click(backButton());
    expect(pathname()).toBe('/settings');
    await press('1 needs attention');

    expect(pathname()).toBe('/sync');
    expect(screen.queryByText('Sync cancelled')).toBeNull();
    expect(inFolders()).toBeDefined();
  });

  it('is worked by keyboard alone, the focus ring on every control', async () => {
    serve({ current: COUNTED });
    await open();
    const keyboard = user();

    expect(await tabbed(keyboard, 2)).toEqual(['Back to Settings', 'Cancel']);
    await keyboard.keyboard('{Enter}');
    await advanceClock(0);
    expect(screen.getByText('Sync cancelled')).toBeDefined();
    screen.getAllByRole('button', { name: 'Back to Settings' })[0].focus();

    expect(await tabbed(keyboard, 2)).toEqual([
      'Sync library',
      'Back to Settings',
    ]);
    await keyboard.keyboard('{Enter}');
    expect(pathname()).toBe('/settings');
  });
});

describe('SyncRun: done', () => {
  it.each([
    [{ added: 4, foldersChecked: 3 }, '4 titles added', 'Checked 3 folders.'],
    [{ added: 1, foldersChecked: 1 }, '1 title added', 'Checked 1 folder.'],
    [
      { added: 0, foldersChecked: 2 },
      'Everything is up to date',
      'Checked 2 folders. Nothing new or missing.',
    ],
  ])('says what %j came to', async (run, headline, line) => {
    serve({ current: makeFinishedSync(run) });

    await open();

    expect(screen.getByRole('status').textContent).toBe(headline);
    expect(screen.getByText(line)).toBeDefined();
  });

  it.each([
    [['F:\\Kids'], 'F:\\Kids couldn’t be reached, so it was skipped.'],
    [
      ['F:\\Kids', 'G:\\Series'],
      '2 folders couldn’t be reached, so they were skipped.',
    ],
  ])('says %j was not reached', async (unreachable, sentence) => {
    serve({ current: makeFinishedSync({ added: 4, unreachable }) });

    await open();

    expect(screen.getByText('4 titles added')).toBeDefined();
    expect(screen.getByText(sentence)).toBeDefined();
  });

  it('goes back to Settings from Done', async () => {
    serve({ current: makeFinishedSync() });
    await open();

    await press('Done');

    expect(pathname()).toBe('/settings');
  });

  it('goes to Settings from Back, also with nothing behind it', async () => {
    serve({ current: makeFinishedSync() });
    await open(['/sync']);

    await press('Back to Settings');

    expect(pathname()).toBe('/settings');
  });

  it('opens the library from View library, offered only when a title was added', async () => {
    serve({ current: makeFinishedSync({ added: 1 }) });
    await open();

    await press('View library');

    expect(pathname()).toBe('/');
  });

  it('offers no View library when nothing was added', async () => {
    serve({ current: makeFinishedSync({ added: 0 }) });

    await open();

    expect(screen.getByRole('button', { name: 'Done' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'View library' })).toBeNull();
  });

  it('is pressed by keyboard alone', async () => {
    serve({ current: makeFinishedSync({ added: 1 }) });
    await open();
    const keyboard = user();

    const reached: (string | null)[] = [];
    for (let step = 0; step < 3; step += 1) {
      await keyboard.tab();
      const focused = document.activeElement as HTMLElement;
      reached.push(focused.getAttribute('aria-label') ?? focused.textContent);
      expect(
        resolvedStyle(focused, { focusVisible: true })['box-shadow']
      ).toContain('0 0 0 3px');
    }

    expect(reached).toEqual(['Back to Settings', 'Done', 'View library']);
    await keyboard.keyboard('{Enter}');
    expect(pathname()).toBe('/');
  });
});

describe('SyncRun: with no run', () => {
  it('draws the Last sync', async () => {
    serve({ last: makeFinishedSync({ added: 4 }) });

    await open();

    expect(pathname()).toBe('/sync');
    expect(screen.getByText('4 titles added')).toBeDefined();
  });

  it('goes to Settings with no Last sync either, leaving no step back here', async () => {
    serve({});

    await open(['/sync']);

    expect(pathname()).toBe('/settings');
    expect(navigationType()).toBe('REPLACE');
  });

  it('goes nowhere until it knows', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => undefined))
    );

    await open();

    expect(pathname()).toBe('/sync');
  });
});

/** The step line as read: each step's text, and which one is the active one. */
const steps = () =>
  within(screen.getByRole('list', { name: 'Steps' }))
    .getAllByRole('listitem')
    .map((step) => ({
      text: step.textContent,
      active: step.getAttribute('aria-current') === 'step',
    }));

const FETCHING = makeCurrentSync({
  phase: 'second',
  done: 2,
  total: 4,
  added: 4,
  currentItem: 'Harbor Lights',
});

describe('SyncRun: the two steps', () => {
  it('moves from the folders to the details, the bar and count starting again', async () => {
    serve({ current: COUNTED });
    await open();
    expect(steps()).toEqual([
      { text: '1Checking folders', active: true },
      { text: '2Fetching details', active: false },
    ]);
    const regions = Array.from(
      document.querySelectorAll('[aria-live="polite"]')
    );

    api.state.current = FETCHING;
    await advanceClock(2_000);

    expect(steps()).toEqual([
      { text: '✓Checking folders', active: false },
      { text: '2Fetching details', active: true },
    ]);
    expect(screen.getByText('Fetching details…')).toBeDefined();
    const line = screen.getByText('Details for 2 of 4 new titles');
    expect(regions.some((region) => region.contains(line))).toBe(true);
    expect(bar().getAttribute('aria-valuenow')).toBe('50');
    expect(screen.getByText('Harbor Lights')).toBeDefined();
    expect(screen.queryByText(/skipped/)).toBeNull();
  });
});

describe('SyncRun: details skipped', () => {
  it.each([
    [
      'no-key',
      'Details and posters will be skipped because there is no TMDB key.',
    ],
    [
      'refused-key',
      'TMDB refused the key. Details and posters will be skipped.',
    ],
    ['offline', 'You’re offline, so details and posters will be skipped.'],
  ] as const)('says so ahead while it runs: %s', async (why, sentence) => {
    serve({ current: { ...COUNTED, detailsSkipped: why } });

    await open();

    expect(screen.getByText(sentence)).toBeDefined();
    expect(steps()).toEqual([
      { text: '1Checking folders', active: true },
      { text: '–Fetching details (skipped)', active: false },
    ]);
    expect(screen.queryByRole('button', { name: 'Add a key' })).toBeNull();
  });

  it.each([
    [
      'no-key',
      'Details and posters were skipped because there is no TMDB key.',
      true,
    ],
    [
      'refused-key',
      'TMDB refused the key. Details and posters were skipped.',
      true,
    ],
    ['offline', 'You’re offline, so details and posters were skipped.', false],
  ] as const)(
    'says so once done, beside a folder not reached: %s',
    async (why, sentence, offersKey) => {
      serve({
        current: makeFinishedSync({
          added: 4,
          detailsSkipped: why,
          unreachable: ['F:\\Kids'],
        }),
      });

      await open();

      expect(screen.getByRole('status').textContent).toBe('4 titles added');
      expect(document.body.textContent).toContain(
        `${sentence} F:\\Kids couldn’t be reached, so it was skipped.`
      );
      expect(
        screen.queryAllByRole('button', { name: 'Add a key' })
      ).toHaveLength(offersKey ? 1 : 0);
    }
  );

  it('opens Settings from Add a key, by keyboard alone', async () => {
    serve({
      current: makeFinishedSync({ added: 1, detailsSkipped: 'no-key' }),
    });
    await open(['/sync']);
    const keyboard = user();

    await keyboard.tab();
    await keyboard.tab();

    const link = screen.getByRole('button', { name: 'Add a key' });
    expect(document.activeElement).toBe(link);
    expect(resolvedStyle(link, { focusVisible: true })['box-shadow']).toContain(
      '0 0 0 3px'
    );
    await keyboard.keyboard('{Enter}');
    expect(pathname()).toBe('/settings');
  });
});

const LOOSE: ImportProblem = {
  id: 'loose-heat',
  kind: 'loose',
  title: 'Heat.mkv',
  reason:
    'This video is loose in E:\\Movies. It needs its own folder, such as E:\\Movies\\Heat. Make one, put the video in it, then sync again. FamilyFlix never moves your files.',
};
const MISSING: ImportProblem = {
  id: 'missing-harbor',
  kind: 'missing',
  title: 'Harbor Lights',
  reason: 'Its video, Harbor Lights.mkv, is no longer on disk.',
  movieId: 'm1',
  takeOut: 'Take out of library',
};
const NO_VIDEO: ImportProblem = {
  id: 'no-video-harbor',
  kind: 'no-video',
  title: 'Harbor Lights',
  reason: 'More than one video.',
};
const NO_ROW: ImportProblem = {
  id: 'no-row-ironwood',
  kind: 'no-row',
  title: 'Ironwood (2018)',
  reason: 'Not in the spreadsheet.',
  guess: 'Ironwood (2018)',
};
const DIFFERS: ImportProblem = {
  id: 'differs-harbor',
  kind: 'differs',
  title: 'Harbor Lights',
  reason: 'The spreadsheet says otherwise.',
  movieId: 'm1',
  differences: [{ field: 'year', label: 'Year', mine: '1998', sheet: '1999' }],
};

const reviewOf = (
  problems: SyncProblem[],
  overrides: Parameters<typeof makeFinishedSync>[0] = {}
) => makeFinishedSync({ raised: problems.length, problems, ...overrides });

const inFolders = () => screen.getByRole('region', { name: 'In your folders' });
const buttonsIn = (element: HTMLElement) =>
  within(element)
    .getAllByRole('button')
    .map((each) => each.getAttribute('aria-label') ?? each.textContent);

/** Presses it, and waits out the loader a slow press would show. */
async function pressAndSettle(name: string | RegExp, nth = 0) {
  await user().click(screen.getAllByRole('button', { name })[nth]);
  await advanceClock(1000);
}

describe('SyncRun: the review', () => {
  it('draws the tiles, the quiet notes, then what to put right in the folders', async () => {
    serve({
      current: reviewOf([LOOSE, MISSING], {
        added: 4,
        detailsSkipped: 'no-key',
        unreachable: ['F:\\'],
      }),
    });

    await open();

    const inOrder = [
      screen.getByText(/titles added/),
      screen.getByText(/need your attention/),
      screen.getByText(/there is no TMDB key.*F:\\ couldn’t be reached/),
      screen.getByRole('heading', { name: 'Needs attention' }),
      within(inFolders()).getByRole('heading', { name: /^In your folders/ }),
      screen.getByText(
        'Fix these in your folders, then sync again. Or skip them for now.'
      ),
      screen.getByText('Heat.mkv'),
    ];
    inOrder.slice(1).forEach((element, index) => {
      expect(
        inOrder[index].compareDocumentPosition(element) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    });
    expect(within(inFolders()).getByText('2 items')).toBeDefined();
    expect(screen.getByText(LOOSE.reason)).toBeDefined();
    expect(screen.getByRole('button', { name: 'Add a key' })).toBeDefined();
    expect(screen.queryByText('Matches on TMDB')).toBeNull();
    // The done face it replaces said this over a run that added nothing.
    expect(screen.queryByText('2 need attention')).toBeNull();
  });

  it('offers a loose video Skip alone', async () => {
    serve({ current: reviewOf([LOOSE]) });
    await open();

    expect(buttonsIn(inFolders())).toEqual(['Skip']);
    expect(screen.queryByRole('link', { name: 'Resolve' })).toBeNull();
  });

  it('offers Resolve on every kind the Movie form can settle, and no other', async () => {
    const drawn: ProblemKind[] = [];
    const kinds: ProblemKind[] = [
      'no-folder',
      'ambiguous',
      'no-video',
      'no-row',
      'failed',
      'unplaced',
      'missing-meta',
      'differs',
      'missing',
      'off-layout',
      'loose',
      'several',
      'none',
    ];
    for (const kind of kinds) {
      serve({ current: reviewOf([{ ...NO_VIDEO, kind }]) });
      await open();
      if (screen.queryByRole('link', { name: 'Resolve' }) !== null) {
        drawn.push(kind);
      }
      cleanup();
    }

    expect(drawn).toEqual(kinds.slice(0, 7));
  });

  it('filters by kind, and only with two kinds or more', async () => {
    serve({ current: reviewOf([LOOSE, NO_VIDEO, NO_ROW]) });
    await open();
    const kinds = screen.getByRole('group', { name: 'Problem kinds' });
    expect(buttonsIn(kinds)).toEqual([
      'All 3',
      'No video 1',
      'Not in sheet 1',
      'Loose video 1',
    ]);

    await press('Loose video 1');
    expect(screen.getByText('Heat.mkv')).toBeDefined();
    expect(screen.queryByText('Harbor Lights')).toBeNull();

    // Its kind emptied, the filter is back to All; then one kind is left.
    await pressAndSettle('Skip');
    expect(screen.getByText('Harbor Lights')).toBeDefined();
    await pressAndSettle('Skip');
    expect(screen.queryByRole('group', { name: 'Problem kinds' })).toBeNull();
  });

  it.each([
    ['Loose video 2', 'Skip all', 'dismiss', ['loose-heat', 'loose-2']],
    ['Differs 1', 'Keep all mine', 'dismiss', ['differs-harbor']],
    [
      'Not in sheet 1',
      'Import all as guessed',
      'import-guessed',
      ['no-row-ironwood'],
    ],
  ])('acts on a whole kind at once: %s, %s', async (kind, bulk, path, ids) => {
    const second = { ...LOOSE, id: 'loose-2', title: 'Ronin.mkv' };
    serve({ current: reviewOf([LOOSE, second, DIFFERS, NO_ROW]) });
    await open();
    await press(kind);

    // The filter row's own comes first; a differs row has one like it.
    await pressAndSettle(bulk);

    expect(api.presses()).toEqual([{ press: path, body: { ids } }]);
    expect(screen.queryByRole('button', { name: kind })).toBeNull();
  });

  it('skips a whole section at once', async () => {
    serve({ current: reviewOf([LOOSE, MISSING, NO_ROW]) });
    await open();

    await pressAndSettle('Skip all in In your folders');

    expect(api.presses()).toEqual([
      {
        press: 'dismiss',
        body: { ids: ['loose-heat', 'missing-harbor', 'no-row-ironwood'] },
      },
    ]);
    expect(
      screen.queryByRole('region', { name: 'In your folders' })
    ).toBeNull();
  });

  it('groups the Problems that share a title, hard kinds first', async () => {
    const soft = { ...DIFFERS, id: 'differs-amelie', title: 'Amelie' };
    serve({ current: reviewOf([soft, DIFFERS, NO_VIDEO]) });
    await open();

    const group = screen.getByRole('button', { name: /^Harbor Lights/ });
    expect(group.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText(NO_VIDEO.reason)).toBeNull();
    expect(
      group.compareDocumentPosition(screen.getByText('Amelie')) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    await user().click(group);
    expect(screen.getByText(NO_VIDEO.reason)).toBeDefined();
    await pressAndSettle('Skip all for Harbor Lights');
    expect(api.presses()).toEqual([
      {
        press: 'dismiss',
        body: { ids: ['differs-harbor', 'no-video-harbor'] },
      },
    ]);
  });

  it('puts each kind’s dot on a group’s header, once a kind, in its colour', async () => {
    const again = { ...NO_VIDEO, id: 'no-video-harbor-2', reason: 'Another.' };
    serve({ current: reviewOf([NO_VIDEO, again, DIFFERS]) });
    await open();

    const group = screen.getByRole('button', { name: /^Harbor Lights/ });
    const dots = Array.from(
      group.querySelectorAll('[aria-hidden="true"]')
    ).filter((mark) => mark.closest('svg') === null);
    expect(dots.map((dot) => resolvedStyle(dot).background)).toEqual([
      theme.colors.danger,
      '#c9a86a',
    ]);
  });

  it('skips one group at once, the other titles staying', async () => {
    serve({ current: reviewOf([NO_VIDEO, DIFFERS, NO_ROW, LOOSE]) });
    await open();

    await pressAndSettle('Skip all for Harbor Lights');

    expect(api.presses()).toEqual([
      {
        press: 'dismiss',
        body: { ids: ['no-video-harbor', 'differs-harbor'] },
      },
    ]);
    expect(screen.queryByText('Harbor Lights')).toBeNull();
    expect(screen.getByText(NO_ROW.reason)).toBeDefined();
    expect(screen.getByText('Heat.mkv')).toBeDefined();
  });

  it('draws a group’s last Problem as a bare row once the others are settled', async () => {
    serve({ current: reviewOf([NO_VIDEO, DIFFERS, LOOSE]) });
    await open();
    await user().click(screen.getByRole('button', { name: /^Harbor Lights/ }));

    await pressAndSettle('Apply choices');

    expect(screen.queryByRole('button', { name: /^Harbor Lights/ })).toBeNull();
    expect(screen.getByText(NO_VIDEO.reason)).toBeDefined();
  });

  it('seats a quoted, an accented and a very long title each in its own row', async () => {
    const titles = [
      'The "Lantern" Keeper\'s Son',
      'Amélie, le fabuleux destin',
      'The Extraordinarily Long Title '.repeat(6).trim(),
    ];
    serve({
      current: reviewOf(
        titles.map((title, at) => ({ ...NO_VIDEO, id: `long-${at}`, title }))
      ),
    });
    await open();

    for (const title of titles) {
      expect(screen.getByText(title)).toBeDefined();
    }
    expect(screen.getAllByRole('button', { name: 'Skip' })).toHaveLength(3);
  });

  it('imports an ambiguous title from the folder pressed', async () => {
    const path = 'E:\\Movies\\Harbor Lights (1998)';
    serve({
      current: reviewOf([
        {
          ...NO_VIDEO,
          id: 'ambiguous-harbor',
          kind: 'ambiguous',
          candidates: [
            { path, name: 'Harbor Lights (1998)', videos: 1 },
            {
              path: 'E:\\Movies\\Harbor Lights',
              name: 'Harbor Lights',
              videos: 2,
            },
          ],
        },
        LOOSE,
      ]),
    });
    await open();

    await pressAndSettle(/Harbor Lights \(1998\)/);

    expect(api.presses()).toEqual([
      { press: 'ambiguous-harbor/pick', body: { folder: path } },
    ]);
    expect(screen.getByText('Heat.mkv')).toBeDefined();
  });

  it('reads All done once the last one is settled', async () => {
    serve({ current: reviewOf([LOOSE], { added: 2 }) });
    await open();

    await pressAndSettle('Skip');

    expect(screen.getByRole('status').textContent).toMatch(/All done/);
    expect(screen.getByText('Everything has been settled.')).toBeDefined();
    expect(screen.queryByText('Needs attention')).toBeNull();
    await press('Done');
    expect(pathname()).toBe('/settings');
  });

  it.each([
    ['Take out of library', MISSING, 'missing-harbor/take-out', undefined],
    [
      'Import as “Ironwood (2018)”',
      NO_ROW,
      'no-row-ironwood/import',
      undefined,
    ],
    [
      'Apply choices',
      DIFFERS,
      'differs-harbor/apply',
      { choices: { year: 'sheet' } },
    ],
  ])('settles a row by %s', async (name, problem, path, body) => {
    serve({ current: reviewOf([problem, LOOSE]) });
    await open();

    await pressAndSettle(name);

    expect(api.presses()).toEqual([{ press: path, body }]);
    expect(screen.queryByText(problem.reason)).toBeNull();
    expect(screen.getByText('Heat.mkv')).toBeDefined();
  });

  it('says politely what a slow press is doing', async () => {
    serve({
      current: reviewOf([MISSING]),
      pressHeld: new Promise(() => undefined),
    });
    await open();

    await pressAndSettle('Take out of library');

    const busy = within(inFolders()).getByRole('status', {
      name: /^Taking out/,
    });
    expect(busy.getAttribute('aria-live')).toBe('polite');
    expect(busy.textContent).toContain('Taking out…');
  });

  it('announces a refusal in its own words, and keeps the row', async () => {
    const error = 'That folder is no longer under a Library folder.';
    serve({
      current: reviewOf([NO_ROW]),
      pressRefusal: { status: 400, error },
    });
    await open();

    await pressAndSettle('Import as “Ironwood (2018)”');

    expect(screen.getByRole('alert').textContent).toBe(error);
    expect(screen.getByText(NO_ROW.reason)).toBeDefined();
  });

  it('is worked by keyboard alone, the focus ring on every control', async () => {
    serve({ current: reviewOf([LOOSE, MISSING]) });
    await open();
    const keyboard = user();
    await press('Missing 1');
    screen.getByRole('button', { name: 'Back to Settings' }).focus();

    const reached: (string | null)[] = [];
    while (reached[reached.length - 1] !== 'Done' && reached.length < 12) {
      await keyboard.tab();
      const focused = document.activeElement as HTMLElement;
      reached.push(focused.getAttribute('aria-label') ?? visibleLabel(focused));
      expect(
        resolvedStyle(focused, { focusVisible: true })['box-shadow']
      ).toContain('0 0 0 3px');
    }

    expect(reached).toEqual([
      'All 2',
      'Loose video 1',
      'Missing 1',
      'Skip all',
      'Take out of library',
      'Skip',
      'Done',
    ]);
  });
});

const SEVERAL: SyncProblem = {
  id: 'several-harbor',
  kind: 'several',
  title: 'Harbor Lights',
  reason: 'Several titles on TMDB match. Pick the right one.',
  movieId: 'm1',
  query: 'Harbor Lights',
  matches: [
    makeCandidate({ tmdbId: 11, title: 'Harbor Lights', year: 1963 }),
    makeCandidate({
      tmdbId: 12,
      title: 'The Harbor Lights',
      year: null,
      genre: 'Thriller',
    }),
  ],
};
const NONE: SyncProblem = {
  id: 'none-sundial',
  kind: 'none',
  title: 'Sundial',
  reason: 'Nothing on TMDB matches this title.',
  movieId: 'm2',
  query: 'Sundial',
};
const NOTHING_FOUND = 'Nothing on TMDB matches that title. Try another.';

const onTmdb = () => screen.getByRole('region', { name: 'Matches on TMDB' });
const matchesFor = (title: string) =>
  screen.getByRole('group', { name: `Matches for ${title}` });
const searchBox = () =>
  screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Search TMDB by title and year',
  });

/** Opens the search box on the one `none` row and searches for a title. */
async function searchFor(title: string) {
  await press('Search by title');
  const keyboard = user();
  await keyboard.clear(searchBox());
  await keyboard.type(searchBox(), `${title}{Enter}`);
  await advanceClock(1000);
}

describe('SyncRun: the matches on TMDB', () => {
  it('gives each section its own count, hint and Skip all, the folders first', async () => {
    serve({ current: reviewOf([SEVERAL, NONE, LOOSE, MISSING, NO_ROW]) });
    await open();

    expect(
      inFolders().compareDocumentPosition(onTmdb()) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(within(inFolders()).getByText('3 items')).toBeDefined();
    expect(within(onTmdb()).getByText('2 items')).toBeDefined();
    expect(
      within(onTmdb()).getByText(
        'Pick the right match. A title you skip stays in your library without details.'
      )
    ).toBeDefined();
    expect(within(onTmdb()).queryByRole('link')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Several matches 1' })
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'No match 1' })).toBeDefined();

    await pressAndSettle('Skip all in Matches on TMDB');

    expect(api.presses()).toEqual([
      {
        press: 'dismiss',
        body: { ids: ['several-harbor', 'none-sundial'] },
      },
    ]);
    expect(
      screen.queryByRole('region', { name: 'Matches on TMDB' })
    ).toBeNull();
    expect(within(inFolders()).getByText('3 items')).toBeDefined();
  });

  it('draws no folders section when only matches are left', async () => {
    serve({ current: reviewOf([NONE]) });
    await open();

    expect(within(onTmdb()).getByText('1 item')).toBeDefined();
    expect(
      screen.queryByRole('region', { name: 'In your folders' })
    ).toBeNull();
  });

  it('draws a card for each match, and saves the one pressed', async () => {
    serve({ current: reviewOf([SEVERAL, LOOSE]) });
    await open();
    const cards = within(matchesFor('Harbor Lights')).getAllByRole('button');
    expect(cards.map((card) => card.textContent)).toEqual([
      'Harbor LightsMovie · 1963 · Drama',
      'The Harbor LightsMovie · Thriller',
    ]);

    await user().click(cards[0]);
    await advanceClock(1000);

    expect(api.presses()).toEqual([
      { press: 'several-harbor/match', body: { tmdbId: 11 } },
    ]);
    expect(screen.getByText('Match saved.')).toBeDefined();
    expect(screen.queryByText(SEVERAL.reason)).toBeNull();
    expect(screen.getByText('Heat.mkv')).toBeDefined();
  });

  it('calls a show’s matches Series', async () => {
    const show = { ...SEVERAL, movieId: undefined, seriesId: 's1' };
    serve({ current: reviewOf([show]) });
    await open();

    expect(screen.getByText('Series · 1963 · Drama')).toBeDefined();
  });

  it('only drops the row of a title since deleted', async () => {
    serve({ current: reviewOf([SEVERAL, LOOSE]) });
    await open();
    api.state.pressRefusal = { status: 404, error: 'No such problem' };
    api.state.current = reviewOf([LOOSE]);

    await user().click(
      within(matchesFor('Harbor Lights')).getAllByRole('button')[0]
    );
    await advanceClock(1000);

    expect(screen.queryByText(SEVERAL.reason)).toBeNull();
    expect(screen.queryByText('Match saved.')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('searches by title, the box filled in, and draws what it finds', async () => {
    serve({ current: reviewOf([NONE]), found: SEVERAL.matches });
    await open();
    expect(screen.queryByRole('textbox')).toBeNull();

    await press('Search by title');

    expect(searchBox().value).toBe('Sundial');
    expect(document.activeElement).toBe(searchBox());
    await pressAndSettle('Search');
    expect(api.presses()).toEqual([
      { press: 'none-sundial/search', body: { query: 'Sundial' } },
    ]);
    expect(within(matchesFor('Sundial')).getAllByRole('button')).toHaveLength(
      2
    );
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('says politely that a search found nothing, and keeps the row', async () => {
    serve({ current: reviewOf([NONE]) });
    await open();

    await searchFor('Sun Dial');

    const line = within(onTmdb()).getByText(NOTHING_FOUND);
    expect(
      line.closest('[aria-live="polite"], [role="status"]')
    ).not.toBeNull();
    expect(screen.getByText('Sundial')).toBeDefined();
    expect(searchBox().value).toBe('Sun Dial');
  });

  it('announces a search that failed in its own words, and keeps the row', async () => {
    const error = 'TMDB could not be reached';
    serve({
      current: reviewOf([NONE]),
      pressRefusal: { status: 503, error },
    });
    await open();

    await searchFor('Sun Dial');

    expect(within(onTmdb()).getByRole('alert').textContent).toBe(error);
    expect(screen.queryByText(NOTHING_FOUND)).toBeNull();
    expect(searchBox().value).toBe('Sun Dial');
  });

  it('says politely that a slow search, and a slow pick, is under way', async () => {
    serve({
      current: reviewOf([NONE, SEVERAL]),
      pressHeld: new Promise(() => undefined),
    });
    await open();

    await user().click(
      within(matchesFor('Harbor Lights')).getAllByRole('button')[0]
    );
    await searchFor('Sun Dial');

    const said = within(onTmdb())
      .getAllByRole('status')
      .filter((each) => each.getAttribute('aria-live') === 'polite')
      .map((each) => each.textContent)
      .join(' ');
    expect(said).toContain('Saving…');
    expect(said).toContain('Searching…');
  });

  it('is worked by keyboard alone, the focus ring on every control', async () => {
    serve({ current: reviewOf([SEVERAL, NONE]) });
    await open();
    const keyboard = user();
    await press('Search by title');
    screen.getByRole('button', { name: 'No match 1' }).focus();

    const reached: (string | null)[] = [];
    while (reached[reached.length - 1] !== 'Done' && reached.length < 12) {
      await keyboard.tab();
      const focused = document.activeElement as HTMLElement;
      reached.push(focused.getAttribute('aria-label') ?? visibleLabel(focused));
      expect(
        resolvedStyle(focused, { focusVisible: true })['box-shadow']
      ).toContain('0 0 0 3px');
    }

    expect(reached).toHaveLength(8);
    expect(reached).toEqual(
      expect.arrayContaining([
        'Skip all in Matches on TMDB',
        'Skip',
        expect.stringContaining('1963'),
        expect.stringContaining('Thriller'),
        'Search TMDB by title and year',
        'Search',
        'Done',
      ])
    );
  });
});

const SHEET = 'C:\\Movies\\library.xlsx';

const importing = (overrides: Parameters<typeof makeCurrentSync>[0] = {}) =>
  makeCurrentSync({
    source: 'sheet',
    sheet: { path: SHEET, rows: 1240 },
    ...overrides,
  });

const imported = (
  problems: SyncProblem[] = [],
  overrides: Parameters<typeof makeFinishedSync>[0] = {}
) =>
  reviewOf(problems, {
    source: 'sheet',
    sheet: { path: SHEET, rows: 1240 },
    ...overrides,
  });

const politely = (words: string) =>
  screen.getByText(words).closest('[aria-live="polite"]');

describe('SyncRun: an Import from spreadsheet', () => {
  it('reads the rows, then adds the titles, each with its count', async () => {
    serve({ current: importing({ done: 310, total: 1240 }) });
    await open();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Import from spreadsheet' })
    ).toBeDefined();
    expect(
      screen.getByText('Adding the titles in your spreadsheet to your library.')
    ).toBeDefined();
    const step = () =>
      within(screen.getByRole('list', { name: 'Steps' }))
        .getAllByRole('listitem')
        .find((each) => each.getAttribute('aria-current') === 'step')
        ?.textContent;
    expect(step()).toContain('Reading the spreadsheet');
    expect(screen.getByText('Reading your spreadsheet…')).toBeDefined();
    expect(politely('Read 310 of 1,240 rows')).not.toBeNull();
    expect(bar().getAttribute('aria-valuenow')).toBe('25');

    api.state.current = importing({ phase: 'second', done: 300, total: 1200 });
    await advanceClock(2_000);

    expect(step()).toContain('Adding titles');
    expect(screen.getByText('Adding titles…')).toBeDefined();
    expect(politely('Added 300 of 1,200 titles')).not.toBeNull();
    expect(screen.queryByText(/details/i)).toBeNull();
  });

  it('says in Settings what it is at, and when it was once finished', async () => {
    serve({ current: importing() });
    await open(['/settings']);
    expect(politely('Reading the spreadsheet…')).not.toBeNull();

    api.state.current = importing({ phase: 'second', done: 1, total: 4 });
    await advanceClock(1_000);
    expect(politely('Adding titles…')).not.toBeNull();

    api.state.current = imported([NO_ROW], {
      finishedAt: '2026-09-13T10:00:14.000Z',
    });
    await advanceClock(1_000);
    expect(politely('Last synced just now')).not.toBeNull();
    expect(
      screen.getByRole('button', { name: '1 needs attention' })
    ).toBeDefined();
  });

  it('says what it read and added once done', async () => {
    serve({ current: imported([], { added: 4 }) });

    await open();

    expect(screen.getByText('4 titles added')).toBeDefined();
    expect(screen.getByText(`Read 1,240 rows from ${SHEET}.`)).toBeDefined();
    expect(screen.queryByText(/details|Checked/)).toBeNull();
  });

  it('draws one section, whatever the kind', async () => {
    const noFolder: SyncProblem = {
      id: 'no-folder-velvet',
      kind: 'no-folder',
      title: 'The Velvet Hour',
      reason: 'No folder found matching this spreadsheet row.',
    };
    serve({ current: imported([noFolder, NO_ROW, DIFFERS, LOOSE, MISSING]) });

    await open();

    const section = screen.getByRole('region', {
      name: 'In your spreadsheet and folders',
    });
    expect(within(section).getByText('5 items')).toBeDefined();
    expect(
      within(section).getByText(
        'Rows and folders FamilyFlix could not place on its own.'
      )
    ).toBeDefined();
    expect(within(section).getByText('The Velvet Hour')).toBeDefined();
    expect(within(section).getByText('Heat.mkv')).toBeDefined();
    expect(screen.queryByText('In your folders')).toBeNull();
    expect(screen.queryByText('Matches on TMDB')).toBeNull();
    // Its two bulk presses are on their kinds, as a sync's are.
    await press('Not in sheet 1');
    await pressAndSettle('Import all as guessed');
    await press('Differs 1');
    await pressAndSettle('Keep all mine');
    expect(api.presses()).toEqual([
      { press: 'import-guessed', body: { ids: [NO_ROW.id] } },
      { press: 'dismiss', body: { ids: [DIFFERS.id] } },
    ]);
  });

  it('has its own words once cancelled, and starts the same file again by keyboard', async () => {
    serve({
      current: importing({ phase: 'second', done: 3, total: 9 }),
      next: importing({ id: 'next' }),
    });
    await open();
    await press('Cancel');
    await advanceClock(0);

    expect(
      screen.getByText('Import cancelled').closest('[role="status"]')
    ).not.toBeNull();
    expect(
      screen.getByText(
        'The titles added so far were kept. Start the import again to add the rest.'
      )
    ).toBeDefined();
    screen.getAllByRole('button', { name: 'Back to Settings' })[0].focus();
    const keyboard = user();
    expect(await tabbed(keyboard, 1)).toEqual(['Start import']);
    await keyboard.keyboard('{Enter}');
    await advanceClock(1_000);

    expect(api.starts()).toEqual([{ source: 'sheet', sheetPath: SHEET }]);
    expect(pathname()).toBe('/sync');
    expect(bar()).toBeDefined();
  });

  it('announces why the same file was refused, the face staying', async () => {
    const error = 'That spreadsheet could not be found.';
    serve({
      current: importing({ phase: 'cancelled', cancelledIn: 'first' }),
      refusal: { status: 400, error },
    });
    await open();

    await press('Start import');
    await advanceClock(1_000);

    expect(screen.getByRole('alert').textContent).toBe(error);
    expect(screen.getByText('Import cancelled')).toBeDefined();
  });
});
