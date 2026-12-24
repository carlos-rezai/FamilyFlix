import type { KeyboardEvent } from 'react';

import { stopActivationKey } from '../stopActivationKey/stopActivationKey';

/**
 * `stopActivationKey` for a card's _Remove_ or _Delete_. The next card's takes
 * the focus under a key still held, and each repeat would click it, so only
 * Enter's first press counts: one press acts on one card. Space clicks as it is
 * let go, so it has no repeats to stop.
 */
export function stopHeldKey(event: KeyboardEvent) {
  stopActivationKey(event);
  if (event.key === 'Enter' && event.repeat) {
    event.preventDefault();
  }
}
