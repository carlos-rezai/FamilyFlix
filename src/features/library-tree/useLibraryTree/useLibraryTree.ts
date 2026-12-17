import { useCallback, useEffect, useMemo, useState } from 'react';

import type { LibraryTree } from '@/types';
import { fetchLibraryTree } from '../api/api';
import {
  NO_FILTER,
  folderKey,
  isFiltering,
  treeCounts,
  treeGenres,
  treeRows,
  treeSummary,
  type TreeCounts,
  type TreeFilter,
  type TreeRow,
} from '../libraryTreeView/libraryTreeView';

/** What the toolbar reads, once the read has landed. */
export interface LibraryTreeToolbar {
  filter: TreeFilter;
  /** Whether any part of the filter is on: _Clear filters_ shows. */
  filtering: boolean;
  counts: TreeCounts;
  /** Every held genre, A to Z. */
  genres: string[];
  /** _37 of 1,439 titles_, or _1,439 titles in 7 folders_. */
  summary: string;
}

export interface LibraryTreeState {
  /** The rows drawn, `null` until the read lands and still if it never does. */
  rows: TreeRow[] | null;
  /** The toolbar's reads, `null` until the read lands. */
  toolbar: LibraryTreeToolbar | null;
  /** Opens a row by its key, or closes it if open. */
  toggle: (key: string) => void;
  /** Draws `count` Title folders under the root keyed `key`. */
  showMore: (key: string, count: number) => void;
  /** Changes part of the filter; the search given settled. */
  changeFilter: (change: Partial<TreeFilter>) => void;
  /** Turns every part of the filter off. */
  clearFilters: () => void;
  /** _Expand folders_: opens every root. */
  expandAll: () => void;
  /** _Collapse all_: closes every root. */
  collapseAll: () => void;
}

/**
 * The **Library tree** a host draws: read once on mount (**Blank until it
 * lands**), every row closed on arrival, and what the view has opened, paged
 * and filtered since, laid out by `libraryTreeView`'s `treeRows`. A root
 * closed under a filter stays closed until the filter changes.
 */
export function useLibraryTree(): LibraryTreeState {
  const [tree, setTree] = useState<LibraryTree | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set());
  const [shown, setShown] = useState<Readonly<Record<string, number>>>({});
  const [filter, setFilter] = useState<TreeFilter>(NO_FILTER);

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

  const filtering = isFiltering(filter);

  const toggle = useCallback(
    (key: string) => {
      const flip = (held: ReadonlySet<string>) => {
        const next = new Set(held);
        if (!next.delete(key)) {
          next.add(key);
        }
        return next;
      };
      if (filtering) {
        setClosed(flip);
      } else {
        setOpen(flip);
      }
    },
    [filtering]
  );

  const showMore = useCallback((key: string, count: number) => {
    setShown((held) => ({ ...held, [key]: count }));
  }, []);

  const changeFilter = useCallback((change: Partial<TreeFilter>) => {
    setFilter((held) => ({ ...held, ...change }));
    setClosed(new Set());
  }, []);

  const clearFilters = useCallback(() => {
    setFilter(NO_FILTER);
    setClosed(new Set());
  }, []);

  const roots = useMemo(
    () => (tree === null ? [] : tree.folders.map(folderKey)),
    [tree]
  );

  const expandAll = useCallback(() => {
    setOpen((held) => new Set([...held, ...roots]));
    setClosed(new Set());
  }, [roots]);

  const collapseAll = useCallback(() => {
    setOpen(new Set());
    setClosed(new Set(roots));
  }, [roots]);

  const rows = useMemo(
    () =>
      tree === null ? null : treeRows(tree, { open, shown, closed }, filter),
    [tree, open, shown, closed, filter]
  );

  const toolbar = useMemo(
    () =>
      tree === null
        ? null
        : {
            filter,
            filtering: isFiltering(filter),
            counts: treeCounts(tree),
            genres: treeGenres(tree),
            summary: treeSummary(tree, filter),
          },
    [tree, filter]
  );

  return {
    rows,
    toolbar,
    toggle,
    showMore,
    changeFilter,
    clearFilters,
    expandAll,
    collapseAll,
  };
}
