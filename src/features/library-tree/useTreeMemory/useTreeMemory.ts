import { useCallback, useContext, useRef, useState } from 'react';
import {
  UNSAFE_NavigationContext as NavigationContext,
  useLocation,
} from 'react-router-dom';

import type { TitlePick } from '@/types';
import { NO_PICK } from '@/utils';
import { NO_FILTER, type TreeFilter } from '../libraryTreeView/libraryTreeView';

/**
 * The **Tree memory**: what the view has filtered, opened and paged, kept
 * per history entry so Back finds the tree as it was left.
 */
export interface TreeMemory {
  filter: TreeFilter;
  open: ReadonlySet<string>;
  closed: ReadonlySet<string>;
  shown: Readonly<Record<string, number>>;
  /** Whether **Select** is on. */
  selecting: boolean;
  /** The **Pick** under it. */
  pick: TitlePick;
}

const CLEAN: TreeMemory = {
  filter: NO_FILTER,
  open: new Set(),
  closed: new Set(),
  shown: {},
  selecting: false,
  pick: NO_PICK,
};

/**
 * Each router's history, its entries' **Tree memory** by `location.key`, as
 * `useRestoredScroll` keeps the scroll: a new visit is a new entry and starts
 * clean. Held for as long as the app runs; never the URL, never
 * `sessionStorage`.
 *
 * Keyed first by the router's navigator (`UNSAFE_NavigationContext`, React
 * Router's only handle on it), because `location.key` is unique only within
 * one history: two `MemoryRouter`s (two suites, or two tests of one) both
 * start at `default`, and would otherwise share an entry.
 */
const memories = new WeakMap<object, Map<string, TreeMemory>>();

/**
 * The **Tree memory** of the history entry drawn, clean on a new one, and its
 * writer. Not `kept`, it starts clean on every mount and is gone on unmount.
 */
export function useTreeMemory(
  kept = true
): [TreeMemory, (change: (held: TreeMemory) => TreeMemory) => void] {
  const { navigator } = useContext(NavigationContext);
  const { key } = useLocation();
  const entries = memories.get(navigator) ?? new Map<string, TreeMemory>();
  memories.set(navigator, entries);

  const [memory, setMemory] = useState<TreeMemory>(
    () => (kept ? entries.get(key) : undefined) ?? CLEAN
  );
  // The writer keeps the entry's memory up to date at once, so a change made
  // as the tree leaves (a search settled on unmount) is kept too.
  const held = useRef(memory);
  const update = useCallback(
    (change: (current: TreeMemory) => TreeMemory) => {
      const next = change(held.current);
      held.current = next;
      if (kept) {
        entries.set(key, next);
      }
      setMemory(next);
    },
    [entries, key, kept]
  );
  return [memory, update];
}
