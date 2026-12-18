import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { KeyboardEvent } from 'react';

import type { LibraryTree } from '@/types';
import { treeRows } from '../libraryTreeView/libraryTreeView';
import { useTreeFocus } from './useTreeFocus';

/**
 * 85, Library tree, the refactor (issue #804): `useTreeFocus(rows, toggle)`,
 * the tree's roving focus. `register(key)` hands a row the callback that
 * takes its focusable element; it answers the same callback for a key across
 * renders, so React never lets go of a row's element and takes it again on
 * every render. A row let go and drawn again is held again, and the keys move
 * the focus to it.
 */

const LIBRARY: LibraryTree = {
  folders: [
    { id: 'f1', path: 'D:\\Movies', reachable: true, scanned: true },
    { id: 'f2', path: 'E:\\Series', reachable: true, scanned: true },
  ],
  titles: [],
};

/** Both roots closed: `f:f1`, then `f:f2`. */
const ROWS = treeRows(LIBRARY, { open: new Set(), shown: {} });

/** A key press as the tree hands it to `onKeyDown`. */
const press = (key: string) =>
  ({ key, preventDefault: () => undefined }) as KeyboardEvent<HTMLElement>;

/** A focusable element in the document, as a row's button is. */
function button(): HTMLButtonElement {
  const element = document.createElement('button');
  document.body.append(element);
  return element;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('useTreeFocus — register', () => {
  it('answers the same callback for a key across renders', () => {
    const { result, rerender } = renderHook(() => useTreeFocus(ROWS, vi.fn()));
    const first = result.current.register('f:f2');

    rerender();

    expect(result.current.register('f:f2')).toBe(first);
  });

  it('answers each key its own callback', () => {
    const { result } = renderHook(() => useTreeFocus(ROWS, vi.fn()));

    expect(result.current.register('f:f1')).not.toBe(
      result.current.register('f:f2')
    );
  });

  it('focuses a row let go and drawn again when the keys move to it', () => {
    const { result } = renderHook(() => useTreeFocus(ROWS, vi.fn()));
    const gone = button();
    const back = button();

    result.current.register('f:f1')(button());
    result.current.register('f:f2')(gone);
    result.current.register('f:f2')(null);
    result.current.register('f:f2')(back);
    act(() => {
      result.current.onKeyDown(press('ArrowDown'));
    });

    expect(result.current.active).toBe('f:f2');
    expect(document.activeElement).toBe(back);
  });
});
