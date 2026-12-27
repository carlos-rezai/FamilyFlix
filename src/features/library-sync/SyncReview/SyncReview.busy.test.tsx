import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { SyncRun } from '../SyncRun/SyncRun';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { SyncProvider } from '@/App/SyncProvider/SyncProvider';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { fakeSyncApi } from '@/test-support/fakeSyncApi/fakeSyncApi';
import { makeFinishedSync } from '@/test-support/makeCurrentSync/makeCurrentSync';
import type { ImportProblem } from '@/types';

/**
 * 94, Library sync, Phase 13 (issue #925): the review's presses in flight, the
 * proof the old import's review carried. A press locks its row at once and is
 * sent once, its loader is drawn after 300 ms and held for 500, and only then
 * does the row leave; a bulk press locks every row it covers.
 */

const missing = (id: string, title: string): ImportProblem => ({
  id,
  kind: 'missing',
  title,
  reason: `${title}.mkv is no longer on disk.`,
  movieId: id,
  takeOut: 'Take out of library',
});
const noRow = (id: string, title: string): ImportProblem => ({
  id,
  kind: 'no-row',
  title,
  reason: `${title} is not in the spreadsheet.`,
  guess: title,
});
const differs = (id: string, title: string): ImportProblem => ({
  id,
  kind: 'differs',
  title,
  reason: `${title} differs in the spreadsheet.`,
  movieId: id,
  differences: [{ field: 'year', label: 'Year', mine: '1998', sheet: '1999' }],
});

let api: ReturnType<typeof fakeSyncApi>;
let answer: () => void;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The review over these Problems, every press held until `answer()`. */
async function open(problems: ImportProblem[]): Promise<void> {
  api = fakeSyncApi({
    current: makeFinishedSync({ raised: problems.length, problems }),
    pressHeld: new Promise((resolve) => {
      answer = resolve;
    }),
  });
  vi.stubGlobal('fetch', vi.fn(api.fetch));
  render(
    <MemoryRouter initialEntries={['/sync']}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <SyncProvider>
            <SyncRun />
          </SyncProvider>
        </SnackbarProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
  await advanceClock(0);
}

const button = (name: string, nth = 0): HTMLElement =>
  screen.getAllByRole('button', { name, hidden: true })[nth];

/** Whether the row holding this Problem's reason is locked. */
const locked = (problem: ImportProblem): boolean =>
  screen.getByText(problem.reason).closest('[aria-busy="true"]') !== null;

const HEAT = missing('heat', 'Heat');
const RONIN = missing('ronin', 'Ronin');

describe('SyncReview: a row’s press in flight', () => {
  it.each([
    ['Skip', 'dismiss'],
    ['Take out of library', 'heat/take-out'],
  ])('locks its row at once, so %s twice is sent once', async (name, path) => {
    await open([HEAT, RONIN]);

    fireEvent.click(button(name));
    expect(locked(HEAT)).toBe(true);
    expect(locked(RONIN)).toBe(false);
    fireEvent.click(button(name));
    await advanceClock(0);

    expect(api.presses().map(({ press }) => press)).toEqual([path]);
  });

  it('draws its loader after 300 ms, and the row leaves once it has been held for 500', async () => {
    await open([HEAT, RONIN]);

    fireEvent.click(button('Skip'));
    await advanceClock(299);
    expect(screen.queryByRole('status', { name: /^Skipping/ })).toBeNull();
    await advanceClock(1);
    expect(screen.getByRole('status', { name: /^Skipping/ })).toBeDefined();

    answer();
    await advanceClock(499);
    expect(locked(HEAT)).toBe(true);
    await advanceClock(1);

    expect(screen.queryByText(HEAT.reason)).toBeNull();
    expect(screen.getByText(RONIN.reason)).toBeDefined();
  });
});

const ROWS = [noRow('cut', 'Director Cut'), noRow('iron', 'Ironwood')];
const DIFFERS = [differs('d1', 'Harbor'), differs('d2', 'Tidewater')];
const OTHER = missing('other', 'Amelie');

describe('SyncReview: a bulk press in flight', () => {
  it.each([
    ['Import all as guessed', /^Not in sheet/, ROWS, 'import-guessed'],
    ['Keep all mine', /^Differs/, DIFFERS, 'dismiss'],
    ['Skip all', /^Not in sheet/, ROWS, 'dismiss'],
  ])(
    '%s locks the rows it covers, is sent once, and they leave after the hold',
    async (name, kind, covered, path) => {
      await open([...covered, OTHER]);
      fireEvent.click(screen.getByRole('button', { name: kind }));

      fireEvent.click(button(name));
      expect(covered.map(locked)).toEqual([true, true]);
      fireEvent.click(button(name));
      await advanceClock(300);

      expect(api.presses()).toEqual([
        { press: path, body: { ids: covered.map(({ id }) => id) } },
      ]);
      answer();
      await advanceClock(499);
      expect(covered.map(locked)).toEqual([true, true]);
      await advanceClock(1);

      expect(screen.queryByText(covered[0].reason)).toBeNull();
      expect(screen.getByText(OTHER.reason)).toBeDefined();
    }
  );

  it('takes no press on a row under a section’s Skip all', async () => {
    await open([HEAT, RONIN]);

    fireEvent.click(button('Skip all in In your folders'));
    fireEvent.click(button('Skip', 0));
    await advanceClock(0);

    expect(api.presses()).toEqual([
      { press: 'dismiss', body: { ids: ['heat', 'ronin'] } },
    ]);
  });
});
