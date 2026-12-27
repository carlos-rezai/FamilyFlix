import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import ImportPage from './ImportPage';
import { theme } from '@/styles/theme';
import {
  LocationProbe,
  navigationType,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { SyncProvider } from '@/App/SyncProvider/SyncProvider';
import { fakeSyncApi } from '@/test-support/fakeSyncApi/fakeSyncApi';

beforeEach(() => {
  const api = fakeSyncApi({}, { '/api/library-folders': [] });
  vi.stubGlobal('fetch', vi.fn(api.fetch));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Import opened from Settings, so Back has somewhere to go — the state the
 * one route into this screen actually creates.
 */
function renderPage(history: string[] = ['/', '/settings', '/import']) {
  return render(
    <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <SyncProvider>
            <Routes>
              <Route path="/" element={<p>the browse home</p>} />
              <Route path="/settings" element={<p>the settings hub</p>} />
              <Route path="/import" element={<ImportPage />} />
            </Routes>
          </SyncProvider>
        </SnackbarProvider>
        <LocationProbe />
      </ThemeProvider>
    </MemoryRouter>
  );
}

/**
 * The measures of every box around the heading, innermost first — the
 * column's is the one the layout sets, wherever the flow's own wrappers sit.
 */
function measuresAroundHeading(): string[] {
  const measures: string[] = [];
  let node = screen.getByRole('heading', {
    level: 1,
    name: 'Import from spreadsheet',
  }).parentElement;
  while (node) {
    measures.push(getComputedStyle(node).maxWidth);
    node = node.parentElement;
  }
  return measures;
}

/**
 * `/import`, composition only: the setup in the **Maintainer surface**, at the
 * one **Page measure** every column screen shares. What it does once mounted is
 * `ImportPage.setup.test`'s.
 */
describe('ImportPage', () => {
  it('draws the column at the one Page measure', async () => {
    renderPage();
    await screen.findByText('Link a folder first');

    expect(measuresAroundHeading()).toContain('960px');
  });

  it('steps back onto Settings from Back', async () => {
    renderPage();
    await screen.findByText('Link a folder first');

    fireEvent.click(screen.getByRole('button', { name: /back/i }));

    expect(pathname()).toBe('/settings');
    expect(navigationType()).toBe('POP');
  });

  it('pushes Settings when opened by its address, so Settings has a Back', async () => {
    renderPage(['/import']);
    await screen.findByText('Link a folder first');

    fireEvent.click(screen.getByRole('button', { name: /back/i }));

    expect(pathname()).toBe('/settings');
    expect(navigationType()).toBe('PUSH');
  });
});
