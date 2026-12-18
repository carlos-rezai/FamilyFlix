import { useCallback, useRef, useState, type KeyboardEvent } from 'react';

import type { TreeRowView } from '../libraryTreeView/libraryTreeView';
import { takesFocus, treeKeyMove } from '../treeKeyMove/treeKeyMove';

export interface TreeFocus {
  /** The key of the row holding the roving focus: the tree's one Tab stop. */
  active: string | null;
  /**
   * The callback that holds a row's focusable element by its key: the same
   * one for a key on every render.
   */
  register: (key: string) => (element: HTMLElement | null) => void;
  /** A row taking the focus, by a press or a Tab, holds the roving focus. */
  onFocusRow: (key: string) => void;
  /** The tree's keys: the arrows, Home and End, by `treeKeyMove`. */
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

/**
 * The **Library tree**'s roving focus: one Tab stop, the row last focused
 * holding it (the first row until one is), the keys moving it among the
 * rows drawn and opening or closing them through `toggle`. Enter and Space
 * are the row's own press, left to its button.
 */
export function useTreeFocus(
  rows: readonly TreeRowView[] | null,
  toggle: (key: string) => void
): TreeFocus {
  const [focused, setFocused] = useState<string | null>(null);
  const elements = useRef(new Map<string, HTMLElement>());

  const drawn = rows ?? [];
  const active =
    drawn.find((row) => row.key === focused && takesFocus(row))?.key ??
    drawn.find(takesFocus)?.key ??
    null;

  // One callback per key, kept: a new one each render would have React let
  // go of every row's element and take it again on every render.
  const callbacks = useRef(
    new Map<string, (element: HTMLElement | null) => void>()
  );
  const register = useCallback((key: string) => {
    const held = callbacks.current.get(key);
    if (held !== undefined) {
      return held;
    }
    const take = (element: HTMLElement | null) => {
      if (element === null) {
        elements.current.delete(key);
      } else {
        elements.current.set(key, element);
      }
    };
    callbacks.current.set(key, take);
    return take;
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (active === null) {
      return;
    }
    const move = treeKeyMove(drawn, active, event.key);
    if (
      move === null &&
      ![
        'ArrowDown',
        'ArrowUp',
        'ArrowLeft',
        'ArrowRight',
        'Home',
        'End',
      ].includes(event.key)
    ) {
      return;
    }
    event.preventDefault();
    if (move === null) {
      return;
    }
    if ('toggle' in move) {
      toggle(move.toggle);
      return;
    }
    setFocused(move.focus);
    elements.current.get(move.focus)?.focus();
  };

  return { active, register, onFocusRow: setFocused, onKeyDown };
}
