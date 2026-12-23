import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { stopActivationKey } from './stopActivationKey';

/**
 * 87, Continue edit, the refactor (issue #820): the other half of `openOnKey`.
 * A control inside a card keeps Enter and Space from the card, which would
 * open as well.
 *
 * `fireEvent` answers `false` when a handler prevented the key's default, and
 * a button's own click is that default.
 */
describe('stopActivationKey', () => {
  function renderControl() {
    const onCardKey = vi.fn();
    render(
      <div onKeyDown={onCardKey}>
        <button type="button" onKeyDown={stopActivationKey} />
      </div>
    );
    return { onCardKey, control: screen.getByRole('button') };
  }

  it.each([
    ['Enter', 'Enter'],
    ['Space', ' '],
  ])('keeps %s from the card, and leaves the control its own', (_name, key) => {
    const { onCardKey, control } = renderControl();

    const defaultRuns = fireEvent.keyDown(control, { key });

    expect(onCardKey).not.toHaveBeenCalled();
    expect(defaultRuns).toBe(true);
  });

  it.each(['ArrowRight', 'Tab', 'Escape', 'a'])(
    'lets %s through to the card',
    (key) => {
      const { onCardKey, control } = renderControl();

      const defaultRuns = fireEvent.keyDown(control, { key });

      expect(onCardKey).toHaveBeenCalledTimes(1);
      expect(defaultRuns).toBe(true);
    }
  );
});
