import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';

export interface RemoveFocus {
  /**
   * The callback that holds a card's _Remove_ by the card's id: the same one
   * for a card on every render.
   */
  register: (cardId: string) => (button: HTMLButtonElement | null) => void;
  /** A card's _Remove_ was pressed. Say so before the title is removed. */
  onPress: (cardId: string) => void;
}

/**
 * The focus after a removal. A pressed _Remove_ leaves with its card, so the
 * row hands the focus to the card that took its place, or to the new last one,
 * or, with none left, to `whenEmpty`. Only a press moves it, and only on the
 * redraw after it: a card that comes back, or in, takes nothing, and focus that
 * is elsewhere by then stays there. Keep `cardIds`' identity until the row
 * redraws.
 */
export function useRemoveFocus(
  cardIds: readonly string[],
  whenEmpty?: RefObject<HTMLElement | null>
): RemoveFocus {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  /** The card whose _Remove_ was pressed, until the row redraws. */
  const pressed = useRef<{ cardId: string; index: number } | null>(null);
  /** The cards as last drawn, for a press said after its render has passed. */
  const drawn = useRef(cardIds);

  useLayoutEffect(() => {
    drawn.current = cardIds;
    const removal = pressed.current;
    pressed.current = null;
    if (
      removal === null ||
      cardIds.includes(removal.cardId) ||
      document.activeElement !== document.body
    ) {
      return;
    }
    if (cardIds.length === 0) {
      whenEmpty?.current?.focus();
      return;
    }
    const heir = cardIds[Math.min(removal.index, cardIds.length - 1)];
    buttons.current.get(heir)?.focus();
  }, [cardIds, whenEmpty]);

  // One callback per card, kept: a new one each render would have React let
  // go of every Remove and take it again on every render.
  const callbacks = useRef(
    new Map<string, (button: HTMLButtonElement | null) => void>()
  );
  const register = useCallback((cardId: string) => {
    const held = callbacks.current.get(cardId);
    if (held !== undefined) {
      return held;
    }
    const take = (button: HTMLButtonElement | null) => {
      if (button === null) {
        buttons.current.delete(cardId);
      } else {
        buttons.current.set(cardId, button);
      }
    };
    callbacks.current.set(cardId, take);
    return take;
  }, []);

  const onPress = (cardId: string) => {
    pressed.current = { cardId, index: drawn.current.indexOf(cardId) };
  };

  return { register, onPress };
}
