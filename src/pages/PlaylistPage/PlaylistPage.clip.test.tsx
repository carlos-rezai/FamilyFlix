import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlaylistPage from './PlaylistPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import {
  makePlaylist,
  playlistDetailJson,
} from '@/test-support/makePlaylist/makePlaylist';

/**
 * 92, Moving backdrop (issue #892): the **Playlist page** stays still with the
 * switch on.
 */
describe('PlaylistPage: no Backdrop clip', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('draws no video with Moving backdrop on', async () => {
    vi.useFakeTimers();
    const detail = playlistDetailJson(
      makePlaylist({
        id: 'fri',
        name: 'Friday family night',
        items: [{ kind: 'movie', movieId: 'm1' }],
      }),
      ['Heat']
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(okResponse(detail)))
    );
    render(
      <MemoryRouter initialEntries={['/playlist/fri']}>
        <ThemeProvider theme={theme}>
          <DisplayPreferenceContext.Provider
            value={makeDisplayPreferenceApi({ movingBackdrop: true })}
          >
            <SnackbarProvider>
              <Routes>
                <Route path="/playlist/:id" element={<PlaylistPage />} />
              </Routes>
            </SnackbarProvider>
          </DisplayPreferenceContext.Provider>
        </ThemeProvider>
      </MemoryRouter>
    );
    await advanceClock(5000);

    expect(
      screen.getByRole('heading', { name: 'Friday family night' })
    ).toBeTruthy();
    expect(document.querySelector('video')).toBeNull();
  });
});
