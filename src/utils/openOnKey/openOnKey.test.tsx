import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { openOnKey } from './openOnKey';

/**
 * 87, Continue edit, Phase 2 (issue #815): the key handling a card that isn't a
 * native button needs, shared by the three cards that hold a control.
 *
 * `fireEvent` answers `false` when a handler prevented the key's default, and
 * Space's default is to scroll the page.
 */
describe('openOnKey', () => {
  function renderControl() {
    const onOpen = vi.fn();
    render(<div role="button" tabIndex={0} onKeyDown={openOnKey(onOpen)} />);
    return { onOpen, control: screen.getByRole('button') };
  }

  it.each([
    ['Enter', 'Enter'],
    ['Space', ' '],
  ])('opens once on %s, and does not scroll', (_name, key) => {
    const { onOpen, control } = renderControl();

    const defaultRuns = fireEvent.keyDown(control, { key });

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(defaultRuns).toBe(false);
  });

  it.each(['ArrowRight', 'Tab', 'Escape', 'a'])(
    'does nothing on %s, and leaves it to the browser',
    (key) => {
      const { onOpen, control } = renderControl();

      const defaultRuns = fireEvent.keyDown(control, { key });

      expect(onOpen).not.toHaveBeenCalled();
      expect(defaultRuns).toBe(true);
    }
  );
});
