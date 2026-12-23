import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { PlaylistTag } from './PlaylistTag';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';

/**
 * 89, Playlists, Phase 3 (issue #840): the **Playlist tag**, the pill that
 * keeps a playlist from being taken for a film: the playlist's icon and the
 * word. Phase 7 (issue #846): a loop mark after the word while **Loop** is on.
 */
describe('PlaylistTag', () => {
  it('says Playlist beside its icon', () => {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <PlaylistTag />
      </ThemeProvider>
    );

    expect(container.textContent).toMatch(/^playlist$/i);
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  it('carries the loop mark after the word while the playlist loops', () => {
    const { container, getByText } = render(
      <ThemeProvider theme={theme}>
        <PlaylistTag loop />
      </ThemeProvider>
    );

    const marks = container.querySelectorAll('svg');
    expect(marks).toHaveLength(2);
    expect(comesBefore(getByText(/^playlist$/i), marks[1])).toBe(true);
  });
});
