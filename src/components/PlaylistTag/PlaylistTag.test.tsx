import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { PlaylistTag } from './PlaylistTag';
import { theme } from '@/styles/theme';

/**
 * 89, Playlists, Phase 3 (issue #840): the **Playlist tag**, the pill that
 * keeps a playlist from being taken for a film: the playlist's icon and the
 * word.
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
});
