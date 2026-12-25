import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';
import type {
  PlayerListRow,
  PlayerListSection,
} from '../playerList/playerList';
import { PlayerListMenu } from './PlayerListMenu';

/**
 * 91, Player list, Phase 2 (issue #883).
 *
 * The **Player list**'s button and the `Menu` it opens upward, from
 * `feat.PlayerControls.dc.html`: sections in, a heading over each that has one,
 * the title playing marked. It knows no show and no playlist: its name is
 * handed to it.
 */
const row = (label: string, playing = false) => ({
  key: label,
  label,
  playing,
  play: vi.fn<() => void>(),
});

const section = (
  heading: string | null,
  ...rows: PlayerListRow[]
): PlayerListSection => ({ heading, rows });

function renderMenu(sections: PlayerListSection[], name = 'Episodes') {
  const onOpenChange = vi.fn<(open: boolean) => void>();
  render(
    <ThemeProvider theme={theme}>
      <PlayerListMenu
        name={name}
        sections={sections}
        onOpenChange={onOpenChange}
      />
      <span>Elsewhere</span>
    </ThemeProvider>
  );
  return { onOpenChange };
}

/** Two seasons, S01E02 playing. */
function twoSeasons() {
  const first = row('S01E01 · The Slip');
  const playing = row('S01E02 · Low Tide', true);
  const last = row('S02E01 · The Auction');
  const sections = [
    section('Season 1', first, playing),
    section('Season 2', last),
  ];
  return { first, playing, last, sections };
}

const button = (name = 'Episodes') =>
  screen.getByRole<HTMLButtonElement>('button', { name });

function open(): HTMLElement {
  fireEvent.click(button());
  return screen.getByRole('menu');
}

describe('PlayerListMenu: the button', () => {
  it('takes the name it is handed, label and tooltip alike', () => {
    renderMenu(twoSeasons().sections, 'Playlist');

    expect(button('Playlist').getAttribute('title')).toBe('Playlist');
  });

  it('is the 44px chrome button with a 22px list icon', () => {
    renderMenu(twoSeasons().sections);

    expect(getComputedStyle(button()).width).toBe('44px');
    const icon = button().querySelector('svg');
    expect(icon?.getAttribute('width')).toBe('22');
    expect(icon?.querySelector('path')?.getAttribute('d')).toBe(
      'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'
    );
  });

  it.each<[string, PlayerListSection[]]>([
    ['no sections', []],
    ['one row', [section('Season 1', row('S01E01', true))]],
    [
      'one row and an empty season',
      [section('Season 0'), section('Season 1', row('S01E01', true))],
    ],
  ])('is disabled with %s, and opens nothing', (_case, sections) => {
    renderMenu(sections);

    expect(button().disabled).toBe(true);
    fireEvent.click(button());
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('is enabled with two rows, across two seasons too', () => {
    renderMenu([
      section('Season 1', row('S01E01', true)),
      section('Season 2', row('S02E01')),
    ]);

    expect(button().disabled).toBe(false);
  });
});

describe('PlayerListMenu: the menu', () => {
  it('lists every row under its season’s heading, in order', () => {
    renderMenu(twoSeasons().sections);

    const children = Array.from(open().children);

    expect(
      children.map((child) => [child.getAttribute('role'), child.textContent])
    ).toEqual([
      ['separator', 'Season 1'],
      ['menuitem', 'S01E01 · The Slip'],
      ['menuitem', 'S01E02 · Low Tide'],
      ['separator', 'Season 2'],
      ['menuitem', 'S02E01 · The Auction'],
    ]);
  });

  it('draws no heading over a section without one', () => {
    renderMenu([section(null, row('Heat', true), row('Ronin'))]);

    const menu = open();

    expect(within(menu).queryByRole('separator')).toBeNull();
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(2);
  });

  it('opens upward from the button’s right edge, at the prototype’s size', () => {
    renderMenu(twoSeasons().sections);

    const style = resolvedStyle(open());

    expect(style.bottom).toBe('54px');
    expect(style.top ?? 'auto').toBe('auto');
    expect(style.right).toBe('0');
    expect(style.left).toBeUndefined();
    expect(style.width).toBe('420px');
    expect(normCss(style['max-height'])).toBe('min(60vh,480px)');
  });

  it('marks the title playing alone, and opens with focus on it', () => {
    renderMenu(twoSeasons().sections);

    const marked = within(open())
      .getAllByRole('menuitem')
      .filter((item) => item.getAttribute('aria-current') === 'true');

    expect(marked.map((item) => item.textContent)).toEqual([
      'S01E02 · Low Tide',
    ]);
    expect(document.activeElement).toBe(marked[0]);
  });

  it('only shuts on the title playing', () => {
    const { sections, first, playing, last } = twoSeasons();
    const { onOpenChange } = renderMenu(sections);
    open();

    fireEvent.click(screen.getByRole('menuitem', { name: playing.label }));

    expect(screen.queryByRole('menu')).toBeNull();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    [first, playing, last].forEach(({ play }) =>
      expect(play).not.toHaveBeenCalled()
    );
  });

  it('plays another row chosen, once, and shuts', () => {
    const { sections, first, playing, last } = twoSeasons();
    renderMenu(sections);
    open();

    fireEvent.click(screen.getByRole('menuitem', { name: last.label }));

    expect(last.play).toHaveBeenCalledTimes(1);
    expect(first.play).not.toHaveBeenCalled();
    expect(playing.play).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('walks past the headings by arrow and chooses with Enter', async () => {
    const user = userEvent.setup();
    const { sections, last } = twoSeasons();
    renderMenu(sections);

    button().focus();
    await user.keyboard('{Enter}{ArrowDown}');
    expect(document.activeElement?.textContent).toBe(last.label);

    await user.keyboard('{Enter}');
    expect(last.play).toHaveBeenCalledTimes(1);
  });
});

describe('PlayerListMenu: saying when it is open', () => {
  it.each([
    ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
    [
      'a press outside',
      () => fireEvent.pointerDown(screen.getByText('Elsewhere')),
    ],
  ])('reports itself open, and shut on %s', (_case, dismiss) => {
    const { onOpenChange } = renderMenu(twoSeasons().sections);
    open();
    expect(onOpenChange).toHaveBeenLastCalledWith(true);

    dismiss();

    expect(screen.queryByRole('menu')).toBeNull();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});
