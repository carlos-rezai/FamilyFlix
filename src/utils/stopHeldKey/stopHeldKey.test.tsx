import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { stopHeldKey } from './stopHeldKey';

/**
 * 89, Playlists, the refactor (issue #860): the key handling of a card's
 * _Remove_ or _Delete_, whose press hands the focus to the next card's.
 *
 * `fireEvent` answers `false` when a handler prevented the key's default, and
 * Enter's default on a button is to click it.
 */
describe('stopHeldKey', () => {
  function renderControl() {
    const onCardKey = vi.fn();
    render(
      <div onKeyDown={onCardKey}>
        <button type="button" onKeyDown={stopHeldKey} />
      </div>
    );
    return { onCardKey, control: screen.getByRole('button') };
  }

  it.each([
    ['Enter', 'Enter'],
    ['Space', ' '],
  ])('keeps %s from the card, and leaves its click', (_name, key) => {
    const { onCardKey, control } = renderControl();

    const defaultRuns = fireEvent.keyDown(control, { key });

    expect(onCardKey).not.toHaveBeenCalled();
    expect(defaultRuns).toBe(true);
  });

  it('makes nothing more of an Enter still held', () => {
    const { onCardKey, control } = renderControl();

    const defaultRuns = fireEvent.keyDown(control, {
      key: 'Enter',
      repeat: true,
    });

    expect(onCardKey).not.toHaveBeenCalled();
    expect(defaultRuns).toBe(false);
  });

  it.each(['ArrowRight', 'Tab', 'Escape'])(
    'lets %s through, held or not',
    (key) => {
      const { onCardKey, control } = renderControl();

      expect(fireEvent.keyDown(control, { key })).toBe(true);
      expect(fireEvent.keyDown(control, { key, repeat: true })).toBe(true);
      expect(onCardKey).toHaveBeenCalledTimes(2);
    }
  );
});
