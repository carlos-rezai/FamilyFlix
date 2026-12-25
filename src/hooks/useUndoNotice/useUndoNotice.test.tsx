import { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { useUndoNotice } from './useUndoNotice';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { useSnackbar } from '@/App/useSnackbar/useSnackbar';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';

/**
 * 88, Watched edit, Phase 3 (issue #824): the **Undo notice**, from its rise to
 * whichever of its ends comes first. The hook answers `raise` and `retract`;
 * its notices go up on the real **Snackbar stack**, which never times them.
 */

/** A notice taken off is drawn for its **Exit** first (issue #906). */
const HOLD = parseFloat(theme.motion.durFast);

type UndoNotice = ReturnType<typeof useUndoNotice>;

/** A screen that hands its hook out, so a test can hold it past the unmount. */
function Owner({ onReady }: { onReady: (notice: UndoNotice) => void }) {
  const notice = useUndoNotice();
  useEffect(() => onReady(notice));
  return null;
}

/** Another caller of the stack, whose notice is not the hook's to take off. */
function Stranger() {
  const { notify } = useSnackbar();
  return (
    <button
      type="button"
      onClick={() =>
        notify({
          variant: 'info',
          message: 'Someone else’s.',
          action: { label: 'Open', onClick: () => undefined },
        })
      }
    >
      Stranger
    </button>
  );
}

function renderOwner() {
  let held: UndoNotice | undefined;
  const hold = (notice: UndoNotice) => {
    held = notice;
  };
  const current = () => {
    if (held === undefined) throw new Error('the owner never rendered');
    return held;
  };
  // The stack is the app's, so it outlives the owner.
  const tree = (present: boolean) => (
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        <Stranger />
        {present && <Owner onReady={hold} />}
      </SnackbarProvider>
    </ThemeProvider>
  );
  const { rerender } = render(tree(true));
  return {
    raise: (message: string, onUndo: () => void = () => undefined) =>
      act(() => {
        current().raise(message, onUndo);
      }),
    retract: () =>
      act(() => {
        current().retract();
      }),
    /** The owner unmounting: another tab, another page. */
    leave: () => rerender(tree(false)),
    strangerSpeaks: () =>
      fireEvent.click(screen.getByRole('button', { name: 'Stranger' })),
  };
}

const isUp = (message: string) => screen.queryByText(message) !== null;

/** One of the buttons on the notice saying `message`. */
function onNotice(message: string, name: 'Undo' | 'Dismiss') {
  const card = screen
    .getAllByRole('status')
    .find((status) => within(status).queryByText(message));
  if (card === undefined) throw new Error(`no notice says ${message}`);
  return within(card).getByRole('button', { name });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useUndoNotice', () => {
  it('raises the message with an Undo, and undoes nothing by itself', () => {
    const owner = renderOwner();
    const onUndo = vi.fn();

    owner.raise('Marked.', onUndo);

    expect(isUp('Marked.')).toBe(true);
    expect(onNotice('Marked.', 'Undo')).toBeTruthy();
    expect(onUndo).not.toHaveBeenCalled();
  });

  it('runs onUndo once on Undo, and the notice and its timer are gone', async () => {
    const owner = renderOwner();
    const onUndo = vi.fn();
    owner.raise('Marked.', onUndo);

    fireEvent.click(onNotice('Marked.', 'Undo'));

    expect(onUndo).toHaveBeenCalledTimes(1);
    await advanceClock(HOLD);
    expect(isUp('Marked.')).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('runs only the undo of the notice pressed', () => {
    const owner = renderOwner();
    const undoFirst = vi.fn();
    const undoSecond = vi.fn();
    owner.raise('First.', undoFirst);
    owner.raise('Second.', undoSecond);

    fireEvent.click(onNotice('First.', 'Undo'));

    expect(undoFirst).toHaveBeenCalledTimes(1);
    expect(undoSecond).not.toHaveBeenCalled();
    expect(isUp('Second.')).toBe(true);
  });
});

describe('useUndoNotice: the 7 seconds', () => {
  it('takes the notice off at 7s and not before, undoing nothing', async () => {
    const owner = renderOwner();
    const onUndo = vi.fn();
    owner.raise('Marked.', onUndo);

    await advanceClock(6_999);
    expect(isUp('Marked.')).toBe(true);

    await advanceClock(1);
    await advanceClock(HOLD);
    expect(isUp('Marked.')).toBe(false);
    expect(onUndo).not.toHaveBeenCalled();
  });

  it('counts each notice from its own rise', async () => {
    const owner = renderOwner();
    owner.raise('First.');
    await advanceClock(3_000);
    owner.raise('Second.');

    await advanceClock(4_000);
    await advanceClock(HOLD);
    expect(isUp('First.')).toBe(false);
    expect(isUp('Second.')).toBe(true);

    await advanceClock(3_000);
    expect(isUp('Second.')).toBe(false);
  });
});

describe('useUndoNotice: retract', () => {
  it('takes every notice of its own off at once, timers too, undoing nothing', async () => {
    const owner = renderOwner();
    const onUndo = vi.fn();
    owner.raise('First.', onUndo);
    owner.raise('Second.', onUndo);

    owner.retract();

    await advanceClock(HOLD);
    expect(isUp('First.')).toBe(false);
    expect(isUp('Second.')).toBe(false);
    expect(onUndo).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('leaves another caller’s notice up', async () => {
    const owner = renderOwner();
    owner.strangerSpeaks();
    owner.raise('Marked.');

    owner.retract();

    await advanceClock(HOLD);
    expect(isUp('Marked.')).toBe(false);
    expect(isUp('Someone else’s.')).toBe(true);
  });

  it('does nothing with no notice up', () => {
    const owner = renderOwner();

    owner.retract();

    expect(screen.queryAllByRole('status')).toEqual([]);
  });

  it('gives a notice raised after it the full 7s', async () => {
    const owner = renderOwner();
    owner.raise('First.');
    await advanceClock(5_000);
    owner.retract();
    owner.raise('Second.');

    await advanceClock(6_999);
    expect(isUp('Second.')).toBe(true);

    await advanceClock(1);
    await advanceClock(HOLD);
    expect(isUp('Second.')).toBe(false);
  });
});

describe('useUndoNotice: once unmounted', () => {
  it('takes its notices and their timers with it, and no one else’s', async () => {
    const owner = renderOwner();
    owner.strangerSpeaks();
    owner.raise('First.');
    owner.raise('Second.');

    owner.leave();

    await advanceClock(HOLD);
    expect(isUp('First.')).toBe(false);
    expect(isUp('Second.')).toBe(false);
    expect(isUp('Someone else’s.')).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('raises nothing, and starts no timer', () => {
    const owner = renderOwner();
    owner.leave();

    owner.raise('Too late.');

    expect(screen.queryAllByRole('status')).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
