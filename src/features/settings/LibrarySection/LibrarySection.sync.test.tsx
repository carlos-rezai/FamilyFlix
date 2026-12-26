import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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
import { makeCurrentSync } from '@/test-support/makeCurrentSync/makeCurrentSync';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';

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

function open(initial: Partial<FakeSyncState>) {
  api = fakeSyncApi(initial);
  vi.stubGlobal('fetch', vi.fn(api.fetch));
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

describe('LibrarySection: Sync library', () => {
  it('starts a sync of the folders and opens its screen', async () => {
    open({ next: makeCurrentSync() });

    await userEvent.click(button());

    expect(await screen.findByText('the run')).toBeDefined();
    expect(pathname()).toBe('/sync');
    expect(api.starts()).toEqual([{ source: 'folders' }]);
  });

  it('is reached and pressed by keyboard, with the focus ring', async () => {
    open({ next: makeCurrentSync() });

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
    await vi.waitFor(() => expect(api.reads()).toBeGreaterThan(1));

    await userEvent.click(button());

    expect(await screen.findByText('the run')).toBeDefined();
    expect(api.starts()).toEqual([]);
  });

  it.each([
    [409, 'An import is already running.'],
    [400, 'Add a library folder first.'],
  ])('says why a start was refused with %i', async (status, error) => {
    open({ refusal: { status, error } });

    await userEvent.click(button());

    expect((await screen.findByRole('alert')).textContent).toBe(error);
    expect(pathname()).toBe('/settings');
  });
});
