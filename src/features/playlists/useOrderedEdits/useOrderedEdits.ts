import { useRef, useState, type Dispatch, type SetStateAction } from 'react';

/** One edit, shown at once and saved in its turn. */
export interface OrderedEdit<T> {
  /** What the edit makes of what is there. */
  apply: (held: T) => T;
  /** Saves it over what is stored, and answers how to write what came back. */
  save: (stored: T) => Promise<(stored: T) => T>;
}

export interface OrderedEdits<T> {
  /** What is stored, with the edits still out laid over it. */
  shown: T | null;
  /** Make an edit. Answers once it is stored or dropped; never rejects. */
  run: (edit: OrderedEdit<T>) => Promise<void>;
  /** Drop every edit still waiting, and any made from now on. */
  close: () => void;
}

/**
 * Edits saved in turn, over a load's `data` and `setData`. An edit shows at
 * once, and its save waits for the one before it, so each is worked out from
 * what is stored by then. What is shown is what is stored with the edits still
 * out laid over it, so a refused one is put back, in silence, by being dropped.
 * The saves go on after the screen is left.
 *
 * A save answers a change to what is stored, not a new whole: what was stored
 * another way while it was out stays. An edit made before anything is read is
 * dropped. Apart from `useOptimisticEdit`, whose saves don't wait for one
 * another.
 */
export function useOrderedEdits<T>(
  data: T | null,
  setData: Dispatch<SetStateAction<T | null>>
): OrderedEdits<T> {
  const [waiting, setWaiting] = useState<OrderedEdit<T>[]>([]);
  // What is stored, for a save that outlives the render it began in.
  const stored = useRef<T | null>(null);
  stored.current = data;
  const lastSave = useRef<Promise<void>>(Promise.resolve());
  const closed = useRef(false);

  const save = async (edit: OrderedEdit<T>): Promise<void> => {
    try {
      if (stored.current !== null && !closed.current) {
        const write = await edit.save(stored.current);
        const written = (held: T | null) =>
          held === null ? null : write(held);
        // The ref too: no render follows once the screen is left.
        stored.current = written(stored.current);
        setData(written);
      }
    } catch {
      // Put back below, as the edit leaves the ones waiting.
    }
    setWaiting((edits) => edits.filter((other) => other !== edit));
  };

  return {
    shown:
      data === null
        ? null
        : waiting.reduce<T>((held, edit) => edit.apply(held), data),
    run: (edit) => {
      setWaiting((edits) => [...edits, edit]);
      lastSave.current = lastSave.current.then(() => save(edit));
      return lastSave.current;
    },
    close: () => {
      closed.current = true;
    },
  };
}
