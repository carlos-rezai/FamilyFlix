import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

import ManageLibraryPage from './ManageLibraryPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import type { LibraryTree } from '@/types';
import { theme } from '@/styles/theme';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeLibraryMovie } from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import { stubScrollMetrics } from '@/test-support/stubScrollMetrics/stubScrollMetrics';

/**
 * 85 — Library tree, Phase 3: "keyboard, accessibility and Tree memory"
 * (issue #796).
 *
 * Back from a title's page onto `/settings/library` finds the **Library
 * tree** as it was left, by its **Tree memory**, and the page's scroll where
 * it was, as every Maintainer page's is.
 */

stubScrollMetrics(6390);

const MOVIES = 'D:\\Movies';

const LIBRARY: LibraryTree = {
  folders: [{ id: 'f1', path: MOVIES, reachable: true, scanned: true }],
  titles: [
    makeLibraryMovie({ id: 'm1', title: 'Die Hard', libraryFolderId: 'f1' }),
    makeLibraryMovie({ id: 'm2', title: 'Heat', libraryFolderId: 'f1' }),
  ],
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(okResponse(LIBRARY)))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function Nav() {
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => navigate('/movie/m1')}>
        open a title’s page
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        history step back
      </button>
    </>
  );
}

function renderPage() {
  return render(
    <MemoryRouter
      initialEntries={['/', '/settings', '/settings/library']}
      initialIndex={2}
    >
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider value={makeDisplayPreferenceApi()}>
          <SnackbarProvider>
            <Routes>
              <Route path="/settings/library" element={<ManageLibraryPage />} />
              <Route path="/movie/:id" element={<p>the title’s page</p>} />
            </Routes>
            <Nav />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

/**
 * The Maintainer sheet: the scroll container the route draws first, the
 * outermost box around the page's heading.
 */
function sheet(container: HTMLElement): HTMLElement {
  const outermost = container.firstElementChild;
  if (!(outermost instanceof HTMLElement)) {
    throw new Error('no sheet drawn');
  }
  expect(
    outermost.contains(
      screen.getByRole('heading', { level: 1, name: 'Manage library' })
    )
  ).toBe(true);
  return outermost;
}

describe('ManageLibraryPage — Back from a title’s page', () => {
  it('restores the tree as it was left and the page’s scroll', async () => {
    const { container } = renderPage();
    await waitFor(() => expect(screen.queryByText(MOVIES)).not.toBeNull());
    fireEvent.click(screen.getByText(MOVIES));
    await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());
    sheet(container).scrollTop = 1200;
    fireEvent.scroll(sheet(container));

    fireEvent.click(
      screen.getByRole('button', { name: 'open a title’s page' })
    );
    await screen.findByText('the title’s page');
    fireEvent.click(screen.getByRole('button', { name: 'history step back' }));

    await waitFor(() => expect(screen.queryByText(MOVIES)).not.toBeNull());
    await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());
    expect(screen.getByText('Die Hard')).toBeDefined();
    expect(sheet(container).scrollTop).toBe(1200);
  });
});
