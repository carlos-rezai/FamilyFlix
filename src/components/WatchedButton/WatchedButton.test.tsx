import { describe, it, expect, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { WatchedButton } from './WatchedButton';
import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';

/**
 * 88 (Watched edit), Phase 2 (issue #823): `mol.WatchedButton` 1:1.
 *
 * The round 36px **Control** at the end of an **Episode row**, drawing the
 * episode's **Status** in one of three faces: an empty ring (unwatched), a
 * ring filled clockwise to `percent` (in progress), or an accent disc with a
 * check (watched). The face is the `status` it is given, never worked out
 * from the percent.
 *
 * Its name is _Watched · S02E04_ in every state, `aria-pressed` carrying the
 * state; the tooltip says the state and what a press does.
 */

type Props = ComponentProps<typeof WatchedButton>;

function renderButton(props: Partial<Props> = {}) {
  return render(
    <ThemeProvider theme={theme}>
      <WatchedButton
        status="unwatched"
        percent={0}
        rowLabel="S02E04"
        onToggle={() => undefined}
        {...props}
      />
    </ThemeProvider>
  );
}

function button(): HTMLElement {
  return screen.getByRole('button', { name: 'Watched · S02E04' });
}

const c = theme.colors;

/** The in-progress fill at `percent`: accent over the border colour. */
const ringAt = (percent: number) =>
  normCss(`conic-gradient(${c.accent} ${percent}%, ${c.border} 0)`);

describe('WatchedButton: its words', () => {
  it.each([
    ['unwatched', 0, 'false', 'Mark as watched'],
    ['in-progress', 40, 'false', 'In progress, click to mark watched'],
    ['watched', 0, 'true', 'Watched, click to mark unwatched'],
  ] as const)(
    'is named for the episode while %s, its state pressed or not and in the tooltip',
    (status, percent, pressed, tooltip) => {
      renderButton({ status, percent });

      expect(button().getAttribute('aria-pressed')).toBe(pressed);
      expect(button().getAttribute('title')).toBe(tooltip);
    }
  );
});

describe('WatchedButton: its three faces', () => {
  it('is a round 36px button', () => {
    renderButton();

    const style = resolvedStyle(button());
    expect(style.width).toBe('36px');
    expect(style.height).toBe('36px');
    expect(style['border-radius']).toBe(theme.radius.pill);
  });

  it('draws an unwatched episode as an empty ring', () => {
    renderButton({ status: 'unwatched' });

    const style = resolvedStyle(button());
    expect(style.background).toBe('transparent');
    expect(style.border).toBe(`2px solid ${c.textFaint}`);
    expect(button().querySelector('svg')).toBeNull();
  });

  it('fills the ring of an episode in progress to its percent', () => {
    renderButton({ status: 'in-progress', percent: 40 });

    expect(resolvedStyle(button()).background).toBe(ringAt(40));
    expect(button().querySelector('svg')).toBeNull();
  });

  it('opens the ring with a surface disc 3px in', () => {
    renderButton({ status: 'in-progress', percent: 40 });

    const discs = Array.from(button().querySelectorAll('*'))
      .map((element) => resolvedStyle(element))
      .filter((style) => style.inset === '3px');
    expect(discs).toHaveLength(1);
    expect(discs[0].background).toBe(c.surface);
  });

  it('draws a watched episode as an accent disc with a check', () => {
    renderButton({ status: 'watched' });

    const style = resolvedStyle(button());
    expect(style.background).toBe(c.accent);
    expect(style.color).toBe('#1a1109');
    expect(button().querySelector('svg')?.getAttribute('width')).toBe('18');
  });

  it('takes its face from the status and not from the percent', () => {
    const { unmount } = renderButton({ status: 'in-progress', percent: 100 });
    expect(resolvedStyle(button()).background).toBe(ringAt(100));
    expect(button().getAttribute('aria-pressed')).toBe('false');
    unmount();

    renderButton({ status: 'unwatched', percent: 40 });
    expect(resolvedStyle(button()).background).toBe('transparent');
  });

  it('draws an empty ring, still in progress, at 0 percent', () => {
    renderButton({ status: 'in-progress', percent: 0 });

    expect(resolvedStyle(button()).background).toBe(ringAt(0));
    expect(button().getAttribute('title')).toBe(
      'In progress, click to mark watched'
    );
  });
});

describe('WatchedButton: pressing it', () => {
  it.each(['unwatched', 'in-progress', 'watched'] as const)(
    'calls onToggle once while %s',
    (status) => {
      const onToggle = vi.fn();
      renderButton({ status, percent: 40, onToggle });

      fireEvent.click(button());

      expect(onToggle).toHaveBeenCalledTimes(1);
    }
  );
});

/** A **Control**'s states, to the prototype's numbers: it never grows. */
describe('WatchedButton: hover, press and keyboard focus', () => {
  it('tints an empty ring in the accent on hover, without growing', () => {
    renderButton({ status: 'unwatched' });

    const hover = resolvedStyle(button(), { hover: true });
    expect(hover['border-color']).toBe(c.accent);
    expect(hover.background).toBe('transparent');
    expect(hover.transform ?? 'none').toBe('none');
  });

  it('keeps the ring’s fill on hover', () => {
    renderButton({ status: 'in-progress', percent: 40 });

    const hover = resolvedStyle(button(), { hover: true });
    expect(hover.background).toBe(ringAt(40));
    expect(hover.transform ?? 'none').toBe('none');
  });

  it('brightens the watched disc on hover and keeps its fill and ink', () => {
    renderButton({ status: 'watched' });

    const hover = resolvedStyle(button(), { hover: true });
    expect(hover.filter).toBe('brightness(1.08)');
    expect(hover.background).toBe(c.accent);
    expect(hover.color).toBe('#1a1109');
    expect(hover.transform ?? 'none').toBe('none');
  });

  it('presses to scale(.92) in 60ms', () => {
    renderButton();

    const press = resolvedStyle(button(), { hover: true, active: true });
    expect(press.transform).toBe(normCss('scale(.92)'));
    expect(press['transition-duration']).toBe('60ms');
  });

  it('wears the 3px focus ring under Tab', () => {
    renderButton();

    const focus = resolvedStyle(button(), { focusVisible: true });
    expect(focus['box-shadow']).toBe(normCss(`0 0 0 3px ${c.focusRing}`));
  });
});
