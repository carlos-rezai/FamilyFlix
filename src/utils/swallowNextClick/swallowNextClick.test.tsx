import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { swallowNextClick } from './swallowNextClick';

/**
 * 88, Watched edit (issue #833): the press that closes a menu must not also
 * press what lies beneath it. A press is a pointerdown and then, usually, a
 * click.
 */
describe('swallowNextClick', () => {
  function renderButton() {
    const onClick = vi.fn();
    render(<button type="button" onClick={onClick} />);
    return { onClick, button: screen.getByRole('button') };
  }

  // Ends a wait a test left standing, so no test meets another's.
  afterEach(() => fireEvent.pointerDown(document.body));

  it('keeps one click from everything, its default included', () => {
    const { onClick, button } = renderButton();
    swallowNextClick();

    const defaultRuns = fireEvent.click(button);

    expect(onClick).not.toHaveBeenCalled();
    expect(defaultRuns).toBe(false);
  });

  it('lets the click after it through', () => {
    const { onClick, button } = renderButton();
    swallowNextClick();
    fireEvent.click(button);

    fireEvent.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['another press', () => fireEvent.pointerDown(document.body)],
    ['a key', () => fireEvent.keyDown(document.body, { key: 'Enter' })],
  ])('gives up at %s: the first never became a click', (_name, begin) => {
    const { onClick, button } = renderButton();
    swallowNextClick();
    begin();

    fireEvent.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
