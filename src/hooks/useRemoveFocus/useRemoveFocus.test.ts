import { afterEach, describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';

import { useRemoveFocus } from './useRemoveFocus';

/**
 * 87, Continue edit, the refactor (issue #820): `useRemoveFocus(cardIds)`, the
 * focus after a removal. A pressed _Remove_ leaves with its card, so the focus
 * goes to the one now in its place, or to the new last one. Only a press moves
 * it. Issue #849: with no card left it goes to `whenEmpty`, and focus that is
 * elsewhere by the redraw stays there. `register(cardId)` answers the same
 * callback for a card on every render.
 */

/** A _Remove_ in the document, named by its card. */
function removeButton(cardId: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.textContent = cardId;
  document.body.append(button);
  return button;
}

/**
 * The row drawn with `drawn`: each card's _Remove_ registered, as React does.
 */
function renderRow(drawn: string[], whenEmpty?: HTMLButtonElement) {
  const buttons = new Map<string, HTMLButtonElement>();
  const emptyRef = whenEmpty && { current: whenEmpty };
  const { result, rerender } = renderHook(
    ({ cardIds }) => {
      const focus = useRemoveFocus(cardIds, emptyRef);
      // Refs are attached before the layout effects run.
      buttons.forEach((button, cardId) => {
        if (!cardIds.includes(cardId)) {
          focus.register(cardId)(null);
          button.remove();
          buttons.delete(cardId);
        }
      });
      cardIds.forEach((cardId) => {
        if (!buttons.has(cardId)) {
          const button = removeButton(cardId);
          buttons.set(cardId, button);
          focus.register(cardId)(button);
        }
      });
      return focus;
    },
    { initialProps: { cardIds: drawn } }
  );
  return {
    focus: result,
    redraw: (cardIds: string[]) => rerender({ cardIds }),
    /** Pressed as a key or a mouse does it: focused first. */
    press: (cardId: string) => {
      buttons.get(cardId)?.focus();
      result.current.onPress(cardId);
    },
  };
}

/** The card whose _Remove_ holds the focus; `null` when the page does. */
const focused = () =>
  document.activeElement === document.body
    ? null
    : (document.activeElement?.textContent ?? null);

afterEach(() => {
  document.body.replaceChildren();
});

describe('useRemoveFocus: once the pressed card is gone', () => {
  it('focuses the Remove in its place', () => {
    const row = renderRow(['a', 'b', 'c']);

    row.press('b');
    row.redraw(['a', 'c']);

    expect(focused()).toBe('c');
  });

  it('focuses the new last one when the last card went', () => {
    const row = renderRow(['a', 'b', 'c']);

    row.press('c');
    row.redraw(['a', 'b']);

    expect(focused()).toBe('b');
  });

  it('moves nothing when the row is emptied', () => {
    const row = renderRow(['a']);

    row.press('a');
    row.redraw([]);

    expect(focused()).toBeNull();
  });
});

describe('useRemoveFocus: the focus with no card left, or already elsewhere', () => {
  it('goes to whenEmpty when the row is emptied', () => {
    const row = renderRow(['a'], removeButton('New'));

    row.press('a');
    row.redraw([]);

    expect(focused()).toBe('New');
  });

  it('stays where it went before the redraw', () => {
    const search = removeButton('Search');
    const row = renderRow(['a', 'b']);

    row.press('a');
    search.focus();
    row.redraw(['b']);

    expect(focused()).toBe('Search');
  });
});

describe('useRemoveFocus: only a press moves it', () => {
  it('moves nothing on a redraw with the pressed card still in it, then or later', () => {
    const row = renderRow(['a', 'b', 'c']);

    row.press('b');
    row.redraw(['a', 'b', 'c']);
    expect(focused()).toBe('b');

    row.redraw(['a', 'c']);
    expect(focused()).toBeNull();
  });

  it('gives nothing to a card that comes back', () => {
    const row = renderRow(['a', 'b', 'c']);
    row.press('b');
    row.redraw(['a', 'c']);

    row.redraw(['a', 'b', 'c']);

    expect(focused()).toBe('c');
  });
});

describe('useRemoveFocus: register', () => {
  it('answers the same callback for a card on every render, and each its own', () => {
    const row = renderRow(['a', 'b']);
    const first = row.focus.current.register('a');

    row.redraw(['a', 'b']);

    expect(row.focus.current.register('a')).toBe(first);
    expect(row.focus.current.register('b')).not.toBe(first);
  });
});
