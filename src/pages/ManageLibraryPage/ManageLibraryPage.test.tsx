import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import ManageLibraryPage from './ManageLibraryPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { theme } from '@/styles/theme';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { stubScrollMetrics } from '@/test-support/stubScrollMetrics/stubScrollMetrics';

/**
 * 47 — Manage library, Phase 1: "the list, read-only" (issue #407); 85 —
 * Library tree, Phase 1 (issue #794): the organism now draws the **Library
 * tree** off `GET /api/library-tree`, and a retired `?tab=` URL still opens
 * it.
 *
 * `/settings/library` — composition only, `LibraryFoldersPage`'s shape: the
 * **Manage library page**'s organism in the **Maintainer surface**, at the
 * one **Page measure**. What the organism does once mounted is tested where
 * it lives.
 */

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(okResponse({ folders: [], titles: [] })))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Opened from Settings, the state the Manage library row creates. */
function renderPage(
  history: string[] = ['/', '/settings', '/settings/library']
) {
  return render(
    <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider value={makeDisplayPreferenceApi()}>
          <SnackbarProvider>
            <Routes>
              <Route path="/" element={<p>the browse home</p>} />
              <Route path="/settings" element={<p>the settings hub</p>} />
              <Route path="/settings/library" element={<ManageLibraryPage />} />
            </Routes>
            <LocationProbe />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

/** The measures of every box around the heading, innermost first. */
function measuresAroundHeading(): string[] {
  const measures: string[] = [];
  let node = screen.getByRole('heading', {
    level: 1,
    name: 'Manage library',
  }).parentElement;
  while (node) {
    measures.push(getComputedStyle(node).maxWidth);
    node = node.parentElement;
  }
  return measures;
}

describe('ManageLibraryPage', () => {
  it('mounts the Manage library organism', async () => {
    renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Manage library' })
    ).toBeDefined();
    expect(await screen.findByText('No Library folders yet.')).toBeDefined();
  });

  it('still mounts the tree at a retired ?tab= URL', async () => {
    renderPage(['/', '/settings', '/settings/library?tab=series']);

    expect(await screen.findByText('No Library folders yet.')).toBeDefined();
  });

  it('draws the column at the one Page measure', () => {
    renderPage();

    expect(measuresAroundHeading()).toContain('880px');
  });

  it('returns to Settings from Back', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(pathname()).toBe('/settings');
    expect(screen.getByText('the settings hub')).toBeDefined();
  });
});

/**
 * 85 — Library tree, Phase 5: "one title's ⋯ menu" (issue #798).
 *
 * Manage library passes `MaintainerLayout` its `backToTop`: the existing
 * **Back-to-top** Fab over the sheet once it is past the **Scroll
 * threshold**, a long tree's way home.
 */
describe('ManageLibraryPage — Back to top', () => {
  stubScrollMetrics(6390);

  /** The sheet: the nearest box around the heading that scrolls. */
  function sheet(): HTMLElement {
    let node = screen.getByRole('heading', {
      level: 1,
      name: 'Manage library',
    }).parentElement;
    while (node && getComputedStyle(node).overflowY !== 'auto') {
      node = node.parentElement;
    }
    if (!node) throw new Error('no scrolling sheet');
    return node;
  }

  const fab = () => screen.queryByRole('button', { name: 'Back to top' });

  it('draws no Fab at the top of the page', async () => {
    renderPage(['/', '/settings', '/settings/library?fresh=top']);
    await screen.findByText('No Library folders yet.');

    expect(fab()).toBeNull();
  });

  it('draws the Fab once the page is scrolled past the threshold', async () => {
    renderPage(['/', '/settings', '/settings/library?fresh=past']);
    await screen.findByText('No Library folders yet.');

    sheet().scrollTop = 1240;
    fireEvent.scroll(sheet());

    expect(fab()).not.toBeNull();
  });
});
