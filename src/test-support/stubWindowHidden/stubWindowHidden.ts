import { act } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';

export interface WindowHiddenStub {
  /** The window is minimised or covered: `document.hidden` turns true. */
  hide: () => void;
  /** It is seen again. */
  show: () => void;
}

/**
 * jsdom's window is never hidden. For the length of the block this is called
 * in, `document.hidden` and `document.visibilityState` answer as the suite
 * says, and each change is announced through `visibilitychange`.
 */
export function stubWindowHidden(): WindowHiddenStub {
  let hidden = false;

  beforeEach(() => {
    hidden = false;
    Object.defineProperties(document, {
      hidden: { configurable: true, get: () => hidden },
      visibilityState: {
        configurable: true,
        get: () => (hidden ? 'hidden' : 'visible'),
      },
    });
  });

  afterEach(() => {
    // jsdom's own live on the prototype, so deleting ours uncovers them.
    delete (document as Partial<Record<'hidden', unknown>>).hidden;
    delete (document as Partial<Record<'visibilityState', unknown>>)
      .visibilityState;
  });

  const turn = (next: boolean) => {
    hidden = next;
    act(() => {
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    });
  };

  return { hide: () => turn(true), show: () => turn(false) };
}
