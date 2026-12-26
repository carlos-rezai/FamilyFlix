import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { FilterDropdown, Menu, MenuItem, Modal } from '@/components';
import { EXIT_MS } from '@/hooks/useExit/useExit';
import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { tickClock } from '@/test-support/tickClock/tickClock';

/**
 * 93, Motion, Phase 7 (issue #905): the Menu's **Exit**. Closed, its panel is
 * still drawn for `durFast`, folding back the way it came with the rows it had;
 * only a picture by then: inert, hidden from assistive technology, its focus
 * handed back and its caller told. Opened again, it is a new opening.
 */

const onOpenChange = vi.fn<(open: boolean) => void>();
const onBeneath = vi.fn<() => void>();

beforeEach(() => {
  vi.useFakeTimers();
  onOpenChange.mockReset();
  onBeneath.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

interface HostProps {
  /** The rows, by their words. */
  rows?: string[];
  /** The marked one. */
  marked?: string;
  align?: 'left' | 'right';
  shieldsPage?: boolean;
}

function Host({
  rows = ['Any', 'Drama', 'Comedy'],
  marked = 'Drama',
  align,
  shieldsPage,
}: HostProps) {
  return (
    <ThemeProvider theme={theme}>
      <Menu
        align={align}
        shieldsPage={shieldsPage}
        onOpenChange={onOpenChange}
        trigger={(props) => <button {...props}>Options</button>}
      >
        {rows.map((row) => (
          <MenuItem
            key={row}
            selected={row === marked}
            onSelect={() => undefined}
          >
            {row}
          </MenuItem>
        ))}
      </Menu>
      <button type="button" onClick={onBeneath}>
        Beneath
      </button>
    </ThemeProvider>
  );
}

const trigger = () => screen.getByRole('button', { name: 'Options' });
const beneath = () => screen.getByRole('button', { name: 'Beneath' });

/** Every panel drawn, a leaving one among them, which no role query finds. */
const panels = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="menu"]'));
const panel = () => {
  expect(panels()).toHaveLength(1);
  return panels()[0];
};
const rowsOf = (menu: HTMLElement) =>
  Array.from(menu.querySelectorAll('[role="menuitem"]'));
const markedOf = (menu: HTMLElement) =>
  rowsOf(menu)
    .filter((row) => row.getAttribute('aria-current') === 'true')
    .map((row) => row.textContent);

/** A real press: a pointerdown, then the click it becomes. */
function press(element: HTMLElement) {
  fireEvent.pointerDown(element);
  fireEvent.click(element);
}

const open = () => fireEvent.click(trigger());
const escape = () => fireEvent.keyDown(document, { key: 'Escape' });

/** Opens the menu, then closes it with Escape. */
function openAndClose(props: HostProps = {}) {
  const view = render(<Host {...props} />);
  open();
  escape();
  return view;
}

/** An element's animation, its fill mode written either way. */
function animationOf(element: HTMLElement) {
  const style = resolvedStyle(element);
  return `${style['animation'] ?? ''} ${style['animation-fill-mode'] ?? ''}`;
}

describe('Menu: how it leaves', () => {
  it('folds its panel back on ffMenuOut over durFast on easeIn, holding the last frame', () => {
    openAndClose();

    const animation = animationOf(panel());
    expect(animation).toContain(
      normCss(`ffMenuOut ${theme.motion.durFast} ${theme.motion.easeIn}`)
    );
    expect(animation).toMatch(/\b(forwards|both)\b/);
  });

  it('is drawn for durFast, then removed', () => {
    openAndClose();

    tickClock(EXIT_MS - 1);
    expect(panels()).toHaveLength(1);

    tickClock(1);
    expect(panels()).toHaveLength(0);
  });

  it('goes at once with a page that goes, and leaves no timer', () => {
    const { unmount } = openAndClose();
    expect(panels()).toHaveLength(1);
    // jsdom's own, one per focus moved, run out first.
    tickClock(0);
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(panels()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('is gone at once under reduced motion', () => {
    const { unmount } = openAndClose();
    // With motion allowed it is held, so the emptiness below is the setting's.
    expect(panels()).toHaveLength(1);
    unmount();
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }))
    );

    openAndClose();

    expect(panels()).toHaveLength(0);
  });

  it('is a filter dropdown’s too, at the place and width it opened at', () => {
    render(
      <ThemeProvider theme={theme}>
        <FilterDropdown
          label="Genre"
          value="Any"
          menuWidth={240}
          options={[
            { label: 'Any', selected: true, onSelect: () => undefined },
          ]}
        />
      </ThemeProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Genre: Any' }));
    escape();

    const style = resolvedStyle(panel());
    expect(style.animation).toContain('ffMenuOut');
    expect(style.top).toBe('54px');
    expect(style['min-width']).toBe('240px');
  });
});

describe('Menu: leaving, only a picture', () => {
  it('is inert and hidden from assistive technology', () => {
    openAndClose();

    expect(panel().closest('[inert]')).not.toBeNull();
    expect(panel().closest('[aria-hidden="true"]')).not.toBeNull();
    // The trigger is no part of the picture.
    expect(trigger().closest('[inert], [aria-hidden="true"]')).toBeNull();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it.each([
    ['Escape', escape],
    ['a press outside', () => press(beneath())],
    ['its trigger', () => press(trigger())],
    [
      'a row',
      () => fireEvent.click(screen.getByRole('menuitem', { name: 'Comedy' })),
    ],
  ])('has told everyone the moment %s closes it', (_way, close) => {
    render(<Host />);
    open();
    expect(onOpenChange.mock.calls).toEqual([[true]]);

    close();

    expect(panels()).toHaveLength(1);
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    expect(document.activeElement).toBe(trigger());

    // And tells nobody again when the picture goes.
    tickClock(EXIT_MS);
    expect(onOpenChange).toHaveBeenCalledTimes(2);
  });

  it('does not take focus back from the page when it is removed', () => {
    openAndClose();
    expect(panels()).toHaveLength(1);
    beneath().focus();

    tickClock(EXIT_MS);

    expect(panels()).toHaveLength(0);
    expect(document.activeElement).toBe(beneath());
  });

  it('leaves the next Escape to the dialog around it', () => {
    const onClose = vi.fn<() => void>();
    render(
      <ThemeProvider theme={theme}>
        <Modal open title="Edit" onClose={onClose}>
          <Menu trigger={(props) => <button {...props}>Options</button>}>
            <MenuItem onSelect={() => undefined}>Any</MenuItem>
          </Menu>
        </Modal>
      </ThemeProvider>
    );
    open();
    fireEvent.keyDown(trigger(), { key: 'Escape' });
    expect(panels()).toHaveLength(1);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(trigger(), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lets the press that closes it reach the page', () => {
    render(<Host />);
    open();

    press(beneath());

    expect(panels()).toHaveLength(1);
    expect(onBeneath).toHaveBeenCalledTimes(1);
  });

  it('swallows that press when it shields the page, and not the next', () => {
    render(<Host shieldsPage />);
    open();

    press(beneath());
    expect(panels()).toHaveLength(1);
    expect(onBeneath).not.toHaveBeenCalled();

    press(beneath());
    expect(panels()).toHaveLength(1);
    expect(onBeneath).toHaveBeenCalledTimes(1);
  });
});

describe('Menu: leaving as it was', () => {
  it('keeps its rows and its mark when the caller’s change as it closes, and after', () => {
    const { rerender } = render(<Host />);
    open();
    const words = rowsOf(panel()).map((row) => row.textContent);
    escape();

    for (const marked of ['Comedy', 'Any']) {
      rerender(<Host rows={['Any', 'Comedy']} marked={marked} />);

      expect(rowsOf(panel()).map((row) => row.textContent)).toEqual(words);
      expect(markedOf(panel())).toEqual(['Drama']);
      expect(document.activeElement).toBe(trigger());
    }
  });

  it('keeps the place it was scrolled to', () => {
    render(<Host />);
    open();
    panel().scrollTop = 120;

    escape();

    expect(panel().scrollTop).toBe(120);
  });

  it('keeps the edge it hangs from', () => {
    openAndClose({ align: 'left' });

    expect(resolvedStyle(panel()).left).toBe('0');
  });
});

describe('Menu: opened again during its Exit', () => {
  /** Closed standing on _Drama_, then opened on _Comedy_ just before it goes. */
  function reopen() {
    const { rerender } = render(<Host />);
    open();
    escape();
    rerender(<Host marked="Comedy" />);
    tickClock(EXIT_MS - 1);
    const leaving = panel();

    open();
    return leaving;
  }

  it('is a new opening: one panel, standing on its marked row', () => {
    const leaving = reopen();

    expect(leaving.isConnected).toBe(false);
    expect(panel().closest('[inert], [aria-hidden="true"]')).toBeNull();
    expect(markedOf(panel())).toEqual(['Comedy']);
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Comedy' })
    );
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
  });

  it('arrives as any opening does, and stays', () => {
    reopen();

    expect(animationOf(panel())).toContain(
      normCss(`ffMenu ${theme.motion.durFast} ${theme.motion.easeOut}`)
    );
    tickClock(EXIT_MS);
    expect(screen.getByRole('menu')).toBe(panel());
  });
});
