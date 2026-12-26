import type { ComponentProps } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { PlaylistItemRow } from './PlaylistItemRow';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import { paintedBackgrounds } from '@/test-support/paintedBackgrounds/paintedBackgrounds';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { tickClock } from '@/test-support/tickClock/tickClock';
import { EXIT_MS } from '@/hooks/useExit/useExit';

/**
 * 89, Playlists, Phase 3 (issue #840): `mol.PlaylistItemRow`, one title of a
 * playlist: its position, its picture (the **Backdrop**, else the gradient),
 * the title over its line, and its kind. The row is one control that opens the
 * title's page. Phase 6 (issue #844): the row the playlist is on has a third
 * line, which says so. Phase 8 (issue #847): its ⋯, a control of its own that
 * names the title and opens a menu of what the caller gives it.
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
  onOpen: () => void = () => undefined,
  menuItems: ComponentProps<typeof PlaylistItemRow>['menuItems'] = []
) {
  return render(
    <ThemeProvider theme={theme}>
      <PlaylistItemRow
        item={{ ...HEAT, ...item }}
        menuItems={menuItems}
        onOpen={onOpen}
      />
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

describe('PlaylistItemRow: its ⋯', () => {
  const more = () => screen.getByRole('button', { name: 'More for Heat' });

  /** The row with two choices, the first disabled. */
  function renderWithMenu() {
    const onOpen = vi.fn();
    const onUp = vi.fn();
    const onRemove = vi.fn();
    renderRow({}, onOpen, [
      { label: 'Move up', disabled: true, onSelect: onUp },
      { label: 'Remove from playlist', onSelect: onRemove },
    ]);
    return { onOpen, onUp, onRemove };
  }

  it('opens a menu of the choices given, in order, and not the title', async () => {
    const { onOpen } = renderWithMenu();
    expect(screen.queryByRole('menu')).toBeNull();

    await userEvent.click(more());

    expect(
      screen
        .getAllByRole('menuitem')
        .map((item) => [item.textContent, item.getAttribute('aria-disabled')])
    ).toEqual([
      ['Move up', 'true'],
      ['Remove from playlist', null],
    ]);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('reports a choice and shuts, without opening the title', async () => {
    const { onOpen, onRemove } = renderWithMenu();

    await userEvent.click(more());
    await userEvent.click(
      screen.getByRole('menuitem', { name: 'Remove from playlist' })
    );

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('does nothing on a disabled choice', async () => {
    const { onOpen, onUp } = renderWithMenu();

    await userEvent.click(more());
    await userEvent.click(screen.getByRole('menuitem', { name: 'Move up' }));

    expect(onUp).not.toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('shuts on a press on the row, which does not open the title', async () => {
    const { onOpen } = renderWithMenu();
    await userEvent.click(more());

    await userEvent.click(screen.getByText('1995 · 2h 50m'));

    expect(screen.queryByRole('menu')).toBeNull();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it.each(['{Enter}', ' '])(
    'is the next stop after the row, and is used from the keyboard on "%s"',
    async (key) => {
      const { onOpen, onRemove } = renderWithMenu();
      const user = userEvent.setup();

      await user.tab();
      await user.tab();
      expect(document.activeElement).toBe(more());
      await user.keyboard(`${key}{ArrowDown}${key}`);

      expect(onRemove).toHaveBeenCalledTimes(1);
      expect(onOpen).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(more());
    }
  );

  it('answers the pointer as ever while it is open, above its neighbours until it shuts', async () => {
    renderWithMenu();
    const height = () => Number(resolvedStyle(row())['z-index'] ?? 0);
    const shut = height();
    const hover = resolvedStyle(row(), { hover: true });

    await userEvent.click(more());

    const open = resolvedStyle(row(), { hover: true });
    expect(open['box-shadow']).toBe(hover['box-shadow']);
    expect(open.transform).toBeUndefined();
    expect(open.position).toBe('relative');
    expect(height()).toBeGreaterThan(shut);

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(height()).toBe(shut));
  });
});

/**
 * 93, Motion, Phase 4 (issue #902): the row is a **Row card**, as the Episode
 * row is: shadow and edge, no travel.
 */
describe('PlaylistItemRow: hover, press and keyboard focus', () => {
  const c = theme.colors;
  const REST = normCss('0 6px 20px rgba(0,0,0,.35)');
  const RAISED = normCss('0 14px 34px rgba(0,0,0,.5)');

  it('rests on the Card shadow, and eases it and the edge at durHover', () => {
    renderRow();

    const resting = resolvedStyle(row());
    const { durHover, easeOut } = theme.motion;
    expect(resting['box-shadow']).toBe(REST);
    for (const property of ['box-shadow', 'border-color']) {
      expect(resting.transition).toContain(
        normCss(`${property} ${durHover} ${easeOut}`)
      );
    }
  });

  it('deepens its shadow and draws the accent line under the pointer', () => {
    renderRow();

    const hover = resolvedStyle(row(), { hover: true });
    expect(hover['box-shadow']).toBe(RAISED);
    expect(hover['border-color']).toBe(normCss(c.accentLine));
  });

  it('returns to the resting shadow on press, in durInstant', () => {
    renderRow();

    const press = resolvedStyle(row(), { hover: true, active: true });
    expect(press['box-shadow']).toBe(REST);
    expect(press['transition-duration']).toBe(theme.motion.durInstant);
  });

  it.each([
    ['at rest', {}],
    ['pointed at', { hover: true }],
    ['focused', { focusVisible: true }],
    ['pressed', { hover: true, active: true }],
    ['pressed from the keyboard', { focusVisible: true, active: true }],
  ])('never moves: no transform %s', (_, state) => {
    renderRow();

    expect(resolvedStyle(row(), state).transform).toBeUndefined();
  });

  it('draws the Card outline clear of the row under Tab', () => {
    renderRow();

    const focus = resolvedStyle(row(), { focusVisible: true });
    expect(focus.outline).toBe(normCss(`2px solid ${c.focusRing}`));
    expect(focus['outline-offset']).toBe('4px');
  });

  it('keeps the accent line on the row the playlist is on, and on no other', () => {
    renderRow();
    expect(resolvedStyle(row()).border).toBe(
      normCss(`1px solid ${c.borderSoft}`)
    );
    cleanup();

    renderRow({ currentLabel: 'Resume' });
    expect(resolvedStyle(row()).border).toBe(
      normCss(`1px solid ${c.accentLine}`)
    );
    for (const state of [{ hover: true }, { hover: true, active: true }]) {
      expect([undefined, normCss(c.accentLine)]).toContain(
        resolvedStyle(row(), state)['border-color']
      );
    }
  });
});

/**
 * 93, Motion, Phase 7 (issue #905): the menu says it is closed the moment it
 * closes, while its panel still folds back over the rows below. The row holds
 * its place above them until the panel has gone, and no longer.
 */
describe('PlaylistItemRow: while its menu leaves', () => {
  const height = () => Number(resolvedStyle(row())['z-index'] ?? 0);
  /** Every panel drawn, a leaving one among them. */
  const panels = () => document.querySelectorAll('[role="menu"]').length;
  const toggle = () =>
    fireEvent.click(screen.getByRole('button', { name: 'More for Heat' }));

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('stays above its neighbours until the panel has gone, and no longer', () => {
    renderRow({}, undefined, [
      { label: 'Remove', disabled: false, onSelect: () => undefined },
    ]);
    const shut = height();
    toggle();
    const raised = height();
    expect(raised).toBeGreaterThan(shut);

    toggle();
    expect([panels(), height()]).toEqual([1, raised]);

    tickClock(EXIT_MS - 1);
    expect([panels(), height()]).toEqual([1, raised]);

    tickClock(1);
    expect([panels(), height()]).toEqual([0, shut]);
  });

  it('stays there when the menu is opened again meanwhile', () => {
    renderRow({}, undefined, [
      { label: 'Remove', disabled: false, onSelect: () => undefined },
    ]);
    toggle();
    const raised = height();
    toggle();
    tickClock(EXIT_MS - 1);
    expect(height()).toBe(raised);

    toggle();
    tickClock(EXIT_MS);

    expect([panels(), height()]).toEqual([1, raised]);
  });
});
