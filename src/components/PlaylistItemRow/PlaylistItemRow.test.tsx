import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { PlaylistItemRow } from './PlaylistItemRow';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import { paintedBackgrounds } from '@/test-support/paintedBackgrounds/paintedBackgrounds';

/**
 * 89, Playlists, Phase 3 (issue #840): `mol.PlaylistItemRow`, one title of a
 * playlist: its position, its picture (the **Backdrop**, else the gradient),
 * the title over its line, and its kind. The row is one control that opens
 * the title's page. Its ⋯ comes later. Phase 6 (issue #844): the row the
 * playlist is on has a third line, which says so.
 */

const BACKDROP = '/api/images/heat/backdrop.jpg';

const HEAT = {
  position: 3,
  title: 'Heat',
  sub: '1995 · 2h 50m',
  tag: 'Movie',
  backdropUrl: BACKDROP as string | null,
  g1: 'rgb(1, 2, 3)',
  g2: 'rgb(4, 5, 6)',
  currentLabel: null as string | null,
};

function renderRow(
  item: Partial<typeof HEAT> = {},
  onOpen: () => void = () => undefined
) {
  return render(
    <ThemeProvider theme={theme}>
      <PlaylistItemRow item={{ ...HEAT, ...item }} onOpen={onOpen} />
    </ThemeProvider>
  );
}

/** The row, named by its title and its kind. */
const row = () => screen.getByRole('button', { name: /Heat.*Movie/ });

describe('PlaylistItemRow', () => {
  it('draws the position, the title, its line and its kind', () => {
    renderRow();

    for (const words of ['3', 'Heat', '1995 · 2h 50m', 'Movie']) {
      expect(screen.getByText(words)).toBeDefined();
    }
  });

  it('draws the line of the row the playlist is on, under the title’s own', () => {
    renderRow({ currentLabel: 'Resume · S01E04' });

    expect(
      comesBefore(
        screen.getByText('1995 · 2h 50m'),
        screen.getByText('Resume · S01E04')
      )
    ).toBe(true);
  });

  it('draws the backdrop as its picture', () => {
    renderRow();

    expect(row().querySelector(`img[src="${BACKDROP}"]`)).not.toBeNull();
  });

  it('draws the gradient when the title has no backdrop', () => {
    renderRow({ backdropUrl: null });

    expect(row().querySelector('img')).toBeNull();
    expect(paintedBackgrounds(row()).join('\n')).toMatch(
      /linear-gradient\([^,]*, rgb\(1, 2, 3\)/
    );
  });

  it('opens on a press', async () => {
    const onOpen = vi.fn();
    renderRow({}, onOpen);

    await userEvent.click(row());

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it.each(['{Enter}', ' '])('opens from the keyboard on "%s"', async (key) => {
    const onOpen = vi.fn();
    renderRow({}, onOpen);
    const user = userEvent.setup();

    await user.tab();
    expect(document.activeElement).toBe(row());
    await user.keyboard(key);

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
