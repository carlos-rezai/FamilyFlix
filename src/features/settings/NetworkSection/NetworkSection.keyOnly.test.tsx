import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { NetworkSection } from './NetworkSection';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';

/**
 * 94, Library sync, Phase 17 (issue #929): Network holds the TMDB key and its
 * test, and nothing else: _Sync metadata & posters_ is gone, and with it the
 * section's read of the enrichment's summary.
 */

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('NetworkSection: the key and its test', () => {
  it('draws nothing else to press, and reads nothing else', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(
        okResponse(
          String(input) === '/api/tmdb/key'
            ? { key: '0123456789abcdef' }
            : { keySet: true, online: true, libraryFolders: [] }
        )
      )
    );
    vi.stubGlobal('fetch', fetchMock);
    render(
      <MemoryRouter>
        <ThemeProvider theme={theme}>
          <SnackbarProvider>
            <NetworkSection />
          </SnackbarProvider>
        </ThemeProvider>
      </MemoryRouter>
    );
    await screen.findByRole('button', { name: 'Test again' });

    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByLabelText('TMDB API key')).toBeDefined();
    expect(document.body.textContent).not.toMatch(/sync/i);
    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual([
      '/api/tmdb/key',
    ]);
  });
});
