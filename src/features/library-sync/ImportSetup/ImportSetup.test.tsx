import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { ImportSetup } from './ImportSetup';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { SyncProvider } from '@/App/SyncProvider/SyncProvider';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { fakeFolderBridge } from '@/test-support/fakeFolderBridge/fakeFolderBridge';
import {
  fakeSyncApi,
  type FakeSyncState,
} from '@/test-support/fakeSyncApi/fakeSyncApi';
import {
  LocationProbe,
  navigationType,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeCurrentSync } from '@/test-support/makeCurrentSync/makeCurrentSync';
import { makeLibraryFolder } from '@/test-support/makeLibraryFolder/makeLibraryFolder';
import { visibleLabel } from '@/test-support/visibleLabel/visibleLabel';
import type { LibraryFolder } from '@/types';

/**
 * 94, Library sync, Phase 12 (issue #924): _Start import_ on the **Loader
 * timing**. It locks at once, reads _Starting…_ past 300 ms and holds that for
 * 500, whatever the start came to. The rest of the setup is
 * `ImportPage.setup.test`'s.
 */

const SHEET = 'C:\\Movies\\library.xlsx';

fakeFolderBridge();

/** Answers the start that is out. */
let answer: () => void;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The setup with its folder read and a start pressed, which is held. */
async function pressStart(state: Partial<FakeSyncState> = {}) {
  await renderSetup([makeLibraryFolder()], state);
  fireEvent.change(screen.getByRole('textbox', { name: 'Spreadsheet' }), {
    target: { value: SHEET },
  });
  fireEvent.click(startButton());
}

/** The setup with its folders read; any POST is held. */
async function renderSetup(
  folders: LibraryFolder[],
  state: Partial<FakeSyncState> = {}
) {
  const api = fakeSyncApi(
    { next: makeCurrentSync({ source: 'sheet' }), ...state },
    { '/api/library-folders': folders }
  );
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  vi.stubGlobal('fetch', async (input: RequestInfo, init?: RequestInit) => {
    if (init?.method === 'POST') await held;
    return api.fetch(input, init);
  });
  render(
    <MemoryRouter initialEntries={['/settings', '/import']}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <SyncProvider>
            <Routes>
              <Route path="/import" element={<ImportSetup />} />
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

const button = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>('button', { name });
const startButton = () => button(/^(Start import|Starting…)$/);

describe('ImportSetup: Start import on the Loader timing', () => {
  it('locks at once with Choose file…, and says Starting… past 300ms', async () => {
    await pressStart();

    expect(startButton().disabled).toBe(true);
    expect(button('Choose file…').disabled).toBe(true);
    await advanceClock(299);
    expect(visibleLabel(startButton())).toBe('Start import');

    await advanceClock(1);
    expect(visibleLabel(startButton())).toBe('Starting…');
    expect(
      startButton().querySelector('[aria-live="polite"]')?.textContent
    ).toBe('Starting…');
  });

  it('opens the run only once the 500ms are out, in the setup’s place', async () => {
    await pressStart();
    await advanceClock(400);
    answer();
    await advanceClock(399);
    expect(pathname()).toBe('/import');

    await advanceClock(1);
    expect(pathname()).toBe('/sync');
    // So Back from the run is Settings, and never the setup again.
    expect(navigationType()).toBe('REPLACE');
  });

  it('says why it was refused only once the 500ms are out, and can be pressed again', async () => {
    const error = 'That spreadsheet could not be found.';
    await pressStart({ refusal: { status: 400, error } });
    await advanceClock(400);
    answer();
    await advanceClock(399);
    expect(screen.queryByRole('alert')).toBeNull();

    await advanceClock(1);
    expect(screen.getByRole('alert').textContent).toBe(error);
    expect(startButton().disabled).toBe(false);
  });

  it('opens nothing over the screen it was left for', async () => {
    await pressStart();
    fireEvent.click(button(/^Back/));
    expect(pathname()).toBe('/settings');

    answer();
    await advanceClock(1_000);

    expect(pathname()).toBe('/settings');
  });
});

describe('ImportSetup: Start import with no linked folder', () => {
  it('is dimmed once, as its outlined self, so it can still be read', async () => {
    await renderSetup([]);

    expect(startButton().disabled).toBe(true);
    const style = getComputedStyle(startButton());
    expect(style.opacity).toBe('1');
    expect(style.color).toBe('rgb(243, 236, 224)');
    const row = startButton().parentElement as HTMLElement;
    expect(getComputedStyle(row).opacity).toBe('0.55');
  });
});
