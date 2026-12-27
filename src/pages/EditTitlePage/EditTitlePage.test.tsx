import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import EditTitlePage from './EditTitlePage';
import { theme } from '@/styles/theme';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(
        okResponse(
          String(input).includes('/api/genres/pool')
            ? { genres: [] }
            : makeMovie({ id: 'm1', title: 'Coco', year: 2017 })
        )
      )
    )
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * `/edit`: composition only, the **Movie form** in the **Maintainer surface**.
 * What the form does once mounted is tested where it lives.
 */
describe('EditTitlePage', () => {
  it('mounts the movie form over the title the URL names', async () => {
    render(
      <MemoryRouter initialEntries={['/edit?movie=m1']}>
        <ThemeProvider theme={theme}>
          <EditTitlePage />
        </ThemeProvider>
      </MemoryRouter>
    );

    const title = await screen.findByRole('textbox', { name: /title/i });
    expect((title as HTMLInputElement).value).toBe('Coco');
    expect(screen.getByRole('button', { name: /save changes/i })).toBeDefined();
  });
});
