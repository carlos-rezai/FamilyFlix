import { useCallback, useEffect, useMemo, useState } from 'react';

import type { LibraryTree } from '@/types';
import { fetchLibraryTree } from '../api/api';
import { treeRows, type TreeRow } from '../libraryTreeView/libraryTreeView';

export interface LibraryTreeState {
  /** The rows drawn, `null` until the read lands and still if it never does. */
  rows: TreeRow[] | null;
  /** Opens a row by its key, or closes it if open. */
  toggle: (key: string) => void;
  /** Draws `count` Title folders under the root keyed `key`. */
  showMore: (key: string, count: number) => void;
}

/**
 * The **Library tree** a host draws: read once on mount (**Blank until it
 * lands**), every row closed on arrival, and what the view has opened and
 * paged since, laid out by `libraryTreeView`'s `treeRows`.
 */
export function useLibraryTree(): LibraryTreeState {
  const [tree, setTree] = useState<LibraryTree | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [shown, setShown] = useState<Readonly<Record<string, number>>>({});

  useEffect(() => {
    let live = true;
    fetchLibraryTree()
      .then((read) => {
        if (live) {
          setTree(read);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const toggle = useCallback((key: string) => {
    setOpen((held) => {
      const next = new Set(held);
      if (!next.delete(key)) {
        next.add(key);
      }
      return next;
    });
  }, []);

  const showMore = useCallback((key: string, count: number) => {
    setShown((held) => ({ ...held, [key]: count }));
  }, []);

  const rows = useMemo(
    () => (tree === null ? null : treeRows(tree, { open, shown })),
    [tree, open, shown]
  );

  return { rows, toggle, showMore };
}
