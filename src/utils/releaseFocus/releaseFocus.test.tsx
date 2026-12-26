import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { releaseFocus } from './releaseFocus';

/** 93, Motion, the refactor (issue #909): a leaving thing keeps no focus. */
describe('releaseFocus', () => {
  function renderButtons() {
    render(
      <>
        <div data-testid="leaving">
          <button type="button">Inside</button>
        </div>
        <button type="button">Outside</button>
      </>
    );
    return {
      leaving: screen.getByTestId('leaving'),
      inside: screen.getByRole('button', { name: 'Inside' }),
      outside: screen.getByRole('button', { name: 'Outside' }),
    };
  }

  it('lets the focus inside the element fall to the page', () => {
    const { leaving, inside } = renderButtons();
    inside.focus();
    expect(document.activeElement).toBe(inside);

    releaseFocus(leaving);

    expect(document.activeElement).toBe(document.body);
  });

  it('lets go of the element’s own focus too', () => {
    const { inside } = renderButtons();
    inside.focus();

    releaseFocus(inside);

    expect(document.activeElement).toBe(document.body);
  });

  it('leaves focus outside the element where it is', () => {
    const { leaving, outside } = renderButtons();
    outside.focus();

    releaseFocus(leaving);

    expect(document.activeElement).toBe(outside);
  });

  it('does nothing with no element', () => {
    const { inside } = renderButtons();
    inside.focus();

    releaseFocus(null);

    expect(document.activeElement).toBe(inside);
  });
});
