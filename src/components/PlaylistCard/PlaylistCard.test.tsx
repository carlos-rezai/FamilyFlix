import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { PlaylistCard } from './PlaylistCard';
import { theme } from '@/styles/theme';

/**
 * 89, Playlists, Phase 2 (issue #837): `mol.PlaylistCard`'s name and count.
 * The whole card is one control, named _Playlist “{name}”, {meta}_.
 */

function renderCard(onOpen: () => void = () => undefined) {
  return render(
    <ThemeProvider theme={theme}>
      <PlaylistCard
        playlist={{ name: 'Friday', meta: '3 titles' }}
        onOpen={onOpen}
      />
    </ThemeProvider>
  );
}

const card = () =>
  screen.getByRole('button', { name: 'Playlist “Friday”, 3 titles' });

describe('PlaylistCard', () => {
  it('draws the playlist’s name over its meta line', () => {
    renderCard();

    expect(screen.getByText('Friday')).toBeDefined();
    expect(screen.getByText('3 titles')).toBeDefined();
  });

  it('opens on a press', async () => {
    const onOpen = vi.fn();
    renderCard(onOpen);

    await userEvent.click(card());

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it.each(['{Enter}', ' '])('opens from the keyboard on "%s"', async (key) => {
    const onOpen = vi.fn();
    renderCard(onOpen);
    const user = userEvent.setup();

    await user.tab();
    expect(document.activeElement).toBe(card());
    await user.keyboard(key);

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
