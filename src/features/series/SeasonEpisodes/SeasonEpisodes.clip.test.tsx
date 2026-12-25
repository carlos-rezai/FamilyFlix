import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { SeasonEpisodes } from './SeasonEpisodes';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { makeSeriesDetail } from '@/test-support/makeSeriesDetail/makeSeriesDetail';

/**
 * 92, Moving backdrop (issue #892): the **Season page** stays still with the
 * switch on, even when the series read it shares carries a **Backdrop clip**.
 */
describe('SeasonEpisodes: no Backdrop clip', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('draws no video with Moving backdrop on', async () => {
    vi.useFakeTimers();
    const detail = {
      ...makeSeriesDetail([['unwatched'], ['unwatched']]),
      backdropClipPath: 'harbor/backdrop.clip.mp4',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) =>
        String(input).includes('/api/series/')
          ? Promise.resolve(okResponse(detail))
          : Promise.reject(new Error(`Unexpected request: ${String(input)}`))
      )
    );
    render(
      <MemoryRouter initialEntries={['/series/harbor/season/2']}>
        <ThemeProvider theme={theme}>
          <DisplayPreferenceContext.Provider
            value={makeDisplayPreferenceApi({ movingBackdrop: true })}
          >
            <SnackbarProvider>
              <Routes>
                <Route
                  path="/series/:id/season/:n"
                  element={<SeasonEpisodes />}
                />
              </Routes>
            </SnackbarProvider>
          </DisplayPreferenceContext.Provider>
        </ThemeProvider>
      </MemoryRouter>
    );
    await advanceClock(5000);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Season 2' })
    ).toBeTruthy();
    expect(document.querySelector('video')).toBeNull();
  });
});
