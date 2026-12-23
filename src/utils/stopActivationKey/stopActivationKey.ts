import type { KeyboardEvent } from 'react';

import { ACTIVATION_KEYS } from '../openOnKey/openOnKey';

/**
 * The key handler of a control inside a card that opens through `openOnKey`:
 * Enter and Space stay the control's own, or the card would open as well. The
 * keyboard twin of stopping the control's click. The browser still makes that
 * click of the key, and any other key passes through to the card and the
 * carousel it sits in.
 */
export function stopActivationKey(event: KeyboardEvent) {
  if (ACTIVATION_KEYS.includes(event.key)) {
    event.stopPropagation();
  }
}
