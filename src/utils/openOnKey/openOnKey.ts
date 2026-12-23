import type { KeyboardEvent } from 'react';

/** The keys that activate a button: read here and by `stopActivationKey` alone. */
export const ACTIVATION_KEYS = ['Enter', ' '];

/**
 * The key handler of a card that takes the button role by hand, because it
 * holds a button of its own: Enter and Space open it. Any other key is left to
 * bubble, since the carousel a card sits in scrolls on arrow keys. The card's
 * own controls use `stopActivationKey`, or their keys would open it as well.
 */
export function openOnKey(onOpen: () => void) {
  return (event: KeyboardEvent) => {
    if (!ACTIVATION_KEYS.includes(event.key)) {
      return;
    }
    // Space scrolls the page by default, which is the wrong thing to happen
    // when someone is activating a card.
    event.preventDefault();
    onOpen();
  };
}
