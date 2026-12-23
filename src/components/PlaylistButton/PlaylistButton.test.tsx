import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { MenuItem } from '@/components';
import { PlaylistButton } from './PlaylistButton';
import { theme } from '@/styles/theme';

/**
 * 89, Playlists, Phase 3 (issue #839): the round **Playlist button**
 * (`mol.PlaylistButton`), whose name says how many playlists hold the title
 * and which opens the rows it is handed.
 */
function renderButton(inCount = 0, onSelect: () => void = () => undefined) {
  return render(
    <ThemeProvider theme={theme}>
      <PlaylistButton variant="round" inCount={inCount}>
        <MenuItem checked={inCount > 0} onSelect={onSelect}>
          Friday
        </MenuItem>
        <MenuItem onSelect={() => undefined}>New playlist…</MenuItem>
      </PlaylistButton>
    </ThemeProvider>
  );
}

const button = () => screen.getByRole('button');

describe('PlaylistButton', () => {
  it.each([
    [0, 'Add to playlist'],
    [1, 'In 1 playlist'],
    [2, 'In 2 playlists'],
  ])('in %i, is named and titled "%s"', (inCount, name) => {
    renderButton(inCount);

    expect(screen.getByRole('button', { name })).toBe(button());
    expect(button().title).toBe(name);
  });

  it.each([
    [0, false],
    [1, true],
    [2, true],
  ])('in %i, has the accent fill: %s', (inCount, filled) => {
    renderButton(inCount);

    expect(
      getComputedStyle(button()).backgroundColor !== 'rgba(0, 0, 0, 0)'
    ).toBe(filled);
  });

  it('says it opens a menu, and claims to be no toggle', () => {
    renderButton(1);

    expect(button().getAttribute('aria-haspopup')).toBe('menu');
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(button().getAttribute('aria-pressed')).toBeNull();
  });

  it('opens, uses a row and gets focus back, all by keyboard', async () => {
    const onSelect = vi.fn();
    renderButton(1, onSelect);
    const user = userEvent.setup();

    await user.tab();
    expect(document.activeElement).toBe(button());
    await user.keyboard('{Enter}');
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(
      screen.getByRole('menuitemcheckbox', { name: 'Friday' })
    );
    await user.keyboard('{Enter}');

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(button());
  });
});
