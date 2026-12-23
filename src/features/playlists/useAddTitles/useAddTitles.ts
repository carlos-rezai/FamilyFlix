import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';

export interface AddTitles {
  /** The **Add titles dialog** is open. */
  adding: boolean;
  /** The _Add titles_ that is always on the page. */
  addButton: RefObject<HTMLButtonElement | null>;
  startAdd: () => void;
  endAdd: () => void;
}

/**
 * Whether the **Add titles dialog** is open. As it closes the dialog gives
 * focus back to the button pressed; the empty words' own _Add titles_ is gone
 * once a title is in, and `addButton` takes the focus in its place.
 */
export function useAddTitles(): AddTitles {
  const [adding, setAdding] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const wasAdding = useRef(false);

  // The dialog has handed focus back by the time this runs.
  useEffect(() => {
    const closed = wasAdding.current && !adding;
    if (closed && document.activeElement === document.body) {
      addButton.current?.focus();
    }
    wasAdding.current = adding;
  }, [adding]);

  const startAdd = useCallback(() => setAdding(true), []);
  const endAdd = useCallback(() => setAdding(false), []);

  return { adding, addButton, startAdd, endAdd };
}
