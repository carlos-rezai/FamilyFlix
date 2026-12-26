import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import {
  useSnackbar,
  type SnackbarNotice,
} from '@/App/useSnackbar/useSnackbar';
import { EXIT_MS } from '@/hooks/useExit/useExit';
import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { snackbarStack } from '@/test-support/snackbarStack/snackbarStack';
import { tickClock } from '@/test-support/tickClock/tickClock';

/**
 * 93, Motion, Phase 8 (issue #906): a snackbar's **Exit**. Taken off, however
 * it goes, it is still drawn for `durFast`, sliding back the way it came; only
 * a picture by then: inert, hidden from assistive technology, its action spent
 * and a second dismissal ignored.
 */

const LIFETIME = 5_000;

const onUndo = vi.fn<() => void>();

const PLAIN: SnackbarNotice = { variant: 'success', message: 'Saved.' };
const REMOVED: SnackbarNotice = {
  variant: 'info',
  message: 'Removed.',
  action: { label: 'Undo', onClick: onUndo },
};
const saying = (message: string): SnackbarNotice => ({ ...PLAIN, message });

let api: ReturnType<typeof useSnackbar>;

function Consumer() {
  api = useSnackbar();
  return null;
}

const renderStack = () =>
  render(
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <Consumer />
      </SnackbarProvider>
    </ThemeProvider>
  );

function raise(notice: SnackbarNotice): number {
  let id = -1;
  act(() => {
    id = api.notify(notice);
  });
  return id;
}

const dismiss = (id: number) => act(() => api.dismiss(id));

/** Every card drawn, oldest first, a leaving one among them. */
const cards = () =>
  Array.from(
    snackbarStack().querySelectorAll<HTMLElement>(
      '[role="status"], [role="alert"]'
    )
  );

/** The one card that says this. */
function card(message: string): HTMLElement {
  const found = cards().filter(
    (drawn) => within(drawn).queryByText(message) !== null
  );
  expect(found).toHaveLength(1);
  return found[0];
}

/** What the stack says, oldest first. */
const messages = () =>
  cards().map((drawn) => within(drawn).getByText(/\.$/).textContent);

/** A card's button, whether or not the card is leaving. */
const button = (message: string, name: string) =>
  within(card(message)).getByRole('button', { name, hidden: true });

const isPicture = (element: HTMLElement) =>
  element.closest('[inert]') !== null &&
  element.closest('[aria-hidden="true"]') !== null;

/** An element's animation, its fill mode written either way. */
function animationOf(element: HTMLElement) {
  const style = resolvedStyle(element);
  return `${style['animation'] ?? ''} ${style['animation-fill-mode'] ?? ''}`;
}

/** Each way a message goes: raise it, then send it off. */
const WAYS: [string, SnackbarNotice, (id: number) => void][] = [
  ['its time up', PLAIN, () => tickClock(LIFETIME)],
  ['its ✕', PLAIN, () => fireEvent.click(button('Saved.', 'Dismiss'))],
  ['its action', REMOVED, () => fireEvent.click(button('Removed.', 'Undo'))],
  ['its caller', PLAIN, (id) => dismiss(id)],
];

beforeEach(() => {
  vi.useFakeTimers();
  onUndo.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('SnackbarProvider: how a message leaves', () => {
  it.each(WAYS)(
    'taken off by %s, slides back on ffSnackOut for durFast, then is removed',
    (_way, notice, takeOff) => {
      renderStack();
      const id = raise(notice);
      const arrived = card(notice.message);
      expect(isPicture(arrived)).toBe(false);

      takeOff(id);

      // The same card, not a second one drawn in its place.
      expect(card(notice.message)).toBe(arrived);
      const animation = animationOf(arrived);
      expect(animation).toContain(
        normCss(`ffSnackOut ${theme.motion.durFast} ${theme.motion.easeIn}`)
      );
      expect(animation).toMatch(/\b(forwards|both)\b/);
      expect(isPicture(arrived)).toBe(true);

      tickClock(EXIT_MS - 1);
      expect(cards()).toHaveLength(1);
      tickClock(1);
      expect(cards()).toHaveLength(0);
    }
  );

  it('is gone at once under reduced motion, and leaves no timer', () => {
    const { unmount } = renderStack();
    dismiss(raise(PLAIN));
    // With motion allowed it is held, so the emptiness below is the setting's.
    expect(cards()).toHaveLength(1);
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

    renderStack();
    dismiss(raise(PLAIN));

    expect(cards()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('goes at once with a stack that goes, and leaves no timer', () => {
    const { unmount } = renderStack();
    dismiss(raise(PLAIN));
    // The Exit's alone: the message's own 5s went with the dismissal.
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('SnackbarProvider: leaving, only a picture', () => {
  it('runs the action at once on the press, and once however often it is pressed', () => {
    renderStack();
    raise(REMOVED);
    const undo = button('Removed.', 'Undo');

    fireEvent.click(undo);
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(undo.isConnected).toBe(true);

    fireEvent.click(undo);
    tickClock(EXIT_MS);
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['its ✕', () => fireEvent.click(button('Removed.', 'Dismiss'))],
    ['its caller', (id: number) => dismiss(id)],
  ])('can’t run its action once taken off by %s', (_way, takeOff) => {
    renderStack();
    takeOff(raise(REMOVED));

    fireEvent.click(button('Removed.', 'Undo'));
    tickClock(EXIT_MS);

    expect(onUndo).not.toHaveBeenCalled();
  });

  it.each(WAYS)(
    'ignores a second dismissal after %s: it goes when it was going to',
    (_way, notice, takeOff) => {
      renderStack();
      const id = raise(notice);
      takeOff(id);

      tickClock(EXIT_MS - 1);
      dismiss(id);
      fireEvent.click(button(notice.message, 'Dismiss'));
      expect(cards()).toHaveLength(1);
      expect(vi.getTimerCount()).toBe(1);

      tickClock(1);
      expect(cards()).toHaveLength(0);
      expect(vi.getTimerCount()).toBe(0);
    }
  );

  it.each([
    ['Undo', REMOVED],
    ['Dismiss', PLAIN],
  ])('lets go of the focus its %s button had', (name, notice) => {
    renderStack();
    const id = raise(notice);
    const pressed = button(notice.message, name);
    act(() => pressed.focus());
    expect(document.activeElement).toBe(pressed);

    dismiss(id);

    expect(pressed.isConnected).toBe(true);
    expect(document.activeElement).toBe(document.body);
  });

  it('takes no focus from anything outside it', () => {
    renderStack();
    raise(REMOVED);
    const leaving = raise(PLAIN);
    const elsewhere = button('Removed.', 'Undo');
    act(() => elsewhere.focus());

    dismiss(leaving);
    expect(isPicture(card('Saved.'))).toBe(true);
    expect(document.activeElement).toBe(elsewhere);

    tickClock(EXIT_MS);
    expect(document.activeElement).toBe(elsewhere);
  });
});

describe('SnackbarProvider: the messages around a leaving one', () => {
  it('keep their order and stay as they were, while it leaves and after', () => {
    renderStack();
    raise(saying('First.'));
    const second = raise(saying('Second.'));
    raise(saying('Third.'));
    const [first, , third] = cards();

    dismiss(second);

    expect(messages()).toEqual(['First.', 'Second.', 'Third.']);
    expect(cards().map(isPicture)).toEqual([false, true, false]);

    tickClock(EXIT_MS);
    expect(messages()).toEqual(['First.', 'Third.']);
    expect(cards()[0]).toBe(first);
    expect(cards()[1]).toBe(third);
  });

  it('one raised meanwhile arrives as usual, nearest the corner, and stays its 5s', () => {
    renderStack();
    raise(REMOVED);
    dismiss(raise(PLAIN));
    tickClock(EXIT_MS - 1);

    raise(saying('Added.'));

    expect(messages()).toEqual(['Removed.', 'Saved.', 'Added.']);
    expect(isPicture(card('Added.'))).toBe(false);
    expect(animationOf(card('Added.'))).toContain(
      normCss(`ffSnackIn ${theme.motion.durSlow} ${theme.motion.easeOut}`)
    );

    tickClock(1);
    expect(messages()).toEqual(['Removed.', 'Added.']);
    tickClock(LIFETIME - 2);
    expect(isPicture(card('Added.'))).toBe(false);
    tickClock(1);
    expect(isPicture(card('Added.'))).toBe(true);
  });

  it('two leaving at once each go in their own time', () => {
    renderStack();
    const first = raise(saying('First.'));
    const second = raise(saying('Second.'));

    dismiss(first);
    tickClock(EXIT_MS / 2);
    dismiss(second);

    tickClock(EXIT_MS / 2);
    expect(messages()).toEqual(['Second.']);
    tickClock(EXIT_MS / 2);
    expect(messages()).toEqual([]);
  });
});
