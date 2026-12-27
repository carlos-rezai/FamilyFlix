import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import ImportPage from './ImportPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { SyncProvider } from '@/App/SyncProvider/SyncProvider';
import { GlobalStyle } from '@/styles/GlobalStyle';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { fakeFolderBridge } from '@/test-support/fakeFolderBridge/fakeFolderBridge';
import {
  fakeSyncApi,
  type FakeSyncState,
} from '@/test-support/fakeSyncApi/fakeSyncApi';
import {
  LocationProbe,
  pathname,
  url,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeCurrentSync } from '@/test-support/makeCurrentSync/makeCurrentSync';
import { makeLibraryFolder } from '@/test-support/makeLibraryFolder/makeLibraryFolder';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import type { LibraryFolder } from '@/types';

/**
 * 94, Library sync, Phase 12 (issue #924).
 *
 * `/import`, from `feat.ImportFlow.dc.html`: setup only. A path, _Choose file…_
 * in the desktop app, and _Start import_, which opens the run's own screen. A
 * refusal is one sentence under the field, and with no **Linked folder** the
 * screen says one comes first.
 */

const SHEET = 'C:\\Movies\\library.xlsx';
const HINT = 'An .xlsx or .csv file with one row for each title.';

let api: ReturnType<typeof fakeSyncApi>;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function open(
  initial: Partial<FakeSyncState> = {},
  folders: LibraryFolder[] = [makeLibraryFolder()]
) {
  api = fakeSyncApi(
    {
      next: makeCurrentSync({
        source: 'sheet',
        sheet: { path: SHEET, rows: 3 },
      }),
      ...initial,
    },
    { '/api/library-folders': folders }
  );
  vi.stubGlobal('fetch', vi.fn(api.fetch));
  render(
    <MemoryRouter initialEntries={['/settings', '/import']}>
      <ThemeProvider theme={theme}>
        <GlobalStyle />
        <SnackbarProvider>
          <SyncProvider>
            <Routes>
              <Route path="/import" element={<ImportPage />} />
              <Route path="*" element={null} />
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

const field = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Spreadsheet' });
const startButton = () => screen.getByRole('button', { name: 'Start import' });

/** What the field is described by: its hint, or why it was refused. */
const note = () =>
  document.getElementById(field().getAttribute('aria-describedby') ?? '');

describe('ImportPage: setup', () => {
  it('is a path and Start import: no folder list, no mode, no TMDB check', async () => {
    await open();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Import from spreadsheet' })
    ).toBeDefined();
    expect(
      screen.getByText(
        'Add the titles in a spreadsheet to your library. Each row finds its video in one of your linked folders.'
      )
    ).toBeDefined();
    expect(screen.getAllByRole('textbox')).toEqual([field()]);
    expect(note()?.textContent).toBe(HINT);
    expect(startButton()).toBeDefined();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByText('D:\\Movies')).toBeNull();
    expect(screen.queryByText('Link a folder first')).toBeNull();
    // A browser has no file dialog to open.
    expect(screen.queryByRole('button', { name: 'Choose file…' })).toBeNull();
  });

  it('starts the file typed by keyboard alone, and opens its run', async () => {
    await open();
    const keyboard = user();
    field().focus();
    await keyboard.keyboard(SHEET);

    await keyboard.tab();
    expect(document.activeElement).toBe(startButton());
    expect(
      resolvedStyle(startButton(), { focusVisible: true })['box-shadow']
    ).toContain('0 0 0 3px');
    await keyboard.keyboard('{Enter}');
    await advanceClock(1_000);

    expect(api.starts()).toEqual([{ source: 'sheet', sheetPath: SHEET }]);
    expect(pathname()).toBe('/sync');
  });

  it.each([
    'That spreadsheet could not be found.',
    'A sync is running. Start the import when it finishes.',
  ])('is refused under the field, the path kept: %s', async (error) => {
    await open({
      refusal: { status: 400, error },
      // Another window's sync, which a refused start is not to be taken to.
      current: makeCurrentSync({ total: 12 }),
    });
    await user().type(field(), 'C:\\gone.csv');

    await user().click(startButton());
    await advanceClock(1_000);

    expect(screen.getByRole('alert')).toBe(note());
    expect(note()?.textContent).toBe(error);
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(field().value).toBe('C:\\gone.csv');
    expect(pathname()).toBe('/import');

    await user().type(field(), 'x');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(note()?.textContent).toBe(HINT);
  });

  it('asks for a file when there is none, sending nothing', async () => {
    await open();

    await user().click(startButton());
    await advanceClock(1_000);

    expect(screen.getByRole('alert').textContent).toBe(
      'Choose a spreadsheet first.'
    );
    expect(api.starts()).toEqual([]);
  });

  it('sends to a folder first with none linked, Start import inert', async () => {
    await open({}, []);
    const card = screen
      .getByText('Link a folder first')
      .closest('[role="status"]');
    expect(card?.textContent).toContain(
      'The spreadsheet lists your titles. The videos come from a folder you have linked.'
    );
    await user().type(field(), SHEET);
    expect(startButton().matches(':disabled')).toBe(true);

    await user().click(screen.getByRole('button', { name: 'Add a folder' }));

    expect(api.starts()).toEqual([]);
    expect(url()).toBe('/settings?add=folder');
  });
});

describe('ImportPage: setup in the desktop app', () => {
  const bridge = fakeFolderBridge();

  it('fills the path from Choose file…, a cancelled pick leaving it', async () => {
    await open();
    bridge.setPickSheet(SHEET);
    await user().click(screen.getByRole('button', { name: 'Choose file…' }));
    await advanceClock(0);
    expect(field().value).toBe(SHEET);

    bridge.setPickSheet(null);
    await user().click(screen.getByRole('button', { name: 'Choose file…' }));
    await advanceClock(0);
    expect(field().value).toBe(SHEET);
  });
});
