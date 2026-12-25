import { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { useActionNotice } from './useActionNotice';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';

/**
 * 89, Playlists, Phase 3 (issue #839): the notice that offers one action under
 * the caller's own label, for 7 seconds, on the real **Snackbar stack**.
 * `useUndoNotice` is this hook called with _Undo_, and its own suite, unedited,
 * proves the rest through it.
 */

/** A notice taken off is drawn for its **Exit** first (issue #906). */
const HOLD = parseFloat(theme.motion.durFast);

type ActionNotice = ReturnType<typeof useActionNotice>;

/** A screen that hands its hook out, so a test can hold it past the unmount. */
function Owner({
  label,
  onReady,
}: {
  label: string;
  onReady: (notice: ActionNotice) => void;
}) {
  const notice = useActionNotice(label);
  useEffect(() => {
    onReady(notice);
  });
  return null;
}

/** Owners by label, all under the one stack, which outlives them. */
function renderOwners(...labels: string[]) {
  const held = new Map<string, ActionNotice>();
  const tree = (present: string[]) => (
    <ThemeProvider theme={theme}>
      <SnackbarProvider>
        {present.map((label) => (
          <Owner
            key={label}
            label={label}
            onReady={(notice) => held.set(label, notice)}
          />
        ))}
      </SnackbarProvider>
    </ThemeProvider>
  );
  const { rerender } = render(tree(labels));
  const notice = (label: string) => {
    const found = held.get(label);
    if (found === undefined) throw new Error(`no owner of ${label}`);
    return found;
  };
  return {
    raise: (
      label: string,
      message: string,
      onAction: () => void = () => undefined
    ) => act(() => notice(label).raise(message, onAction)),
    retract: (label: string) => act(() => notice(label).retract()),
    leave: () => rerender(tree([])),
  };
}

const isUp = (message: string) => screen.queryByText(message) !== null;

/** The names of the buttons on the notice saying `message`. */
function buttonsOn(message: string) {
  const card = screen
    .getAllByRole('status')
    .find((status) => within(status).queryByText(message));
  if (card === undefined) throw new Error(`no notice says ${message}`);
  return within(card).getAllByRole('button');
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useActionNotice', () => {
  it('offers its action under the label it was given', () => {
    const owners = renderOwners('Open');
    const onAction = vi.fn();

    owners.raise('Open', 'Added.', onAction);

    const names = buttonsOn('Added.').map((button) => button.textContent);
    expect(names).toContain('Open');
    expect(names).not.toContain('Undo');
    expect(onAction).not.toHaveBeenCalled();
  });

  it('runs the action once, and the notice and its timer are gone', async () => {
    const owners = renderOwners('Open');
    const onAction = vi.fn();
    owners.raise('Open', 'Added.', onAction);

    fireEvent.click(screen.getByRole('button', { name: 'Open' }));

    expect(onAction).toHaveBeenCalledTimes(1);
    await advanceClock(HOLD);
    expect(isUp('Added.')).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('takes the notice off at 7s and not before, running nothing', async () => {
    const owners = renderOwners('Open');
    const onAction = vi.fn();
    owners.raise('Open', 'Added.', onAction);

    await advanceClock(6_999);
    expect(isUp('Added.')).toBe(true);

    await advanceClock(1);
    await advanceClock(HOLD);
    expect(isUp('Added.')).toBe(false);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('retracts its own notices and leaves another owner’s up', async () => {
    const owners = renderOwners('Open', 'Undo');
    owners.raise('Open', 'First.');
    owners.raise('Open', 'Second.');
    owners.raise('Undo', 'Removed.');

    owners.retract('Open');

    await advanceClock(HOLD);
    expect(isUp('First.')).toBe(false);
    expect(isUp('Second.')).toBe(false);
    expect(isUp('Removed.')).toBe(true);
  });

  it('goes with its owner, timers too, and raises nothing afterwards', async () => {
    const owners = renderOwners('Open');
    owners.raise('Open', 'Added.');

    owners.leave();
    await advanceClock(HOLD);
    expect(isUp('Added.')).toBe(false);

    owners.raise('Open', 'Too late.');
    expect(isUp('Too late.')).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
