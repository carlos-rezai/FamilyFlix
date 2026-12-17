import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  UNSAFE_NavigationContext as NavigationContext,
  useLocation,
} from 'react-router-dom';

import { deleteMovie } from '@/api/deleteMovie/deleteMovie';
import { deleteSeries } from '@/api/deleteSeries/deleteSeries';
import { useDelayedBusy } from '@/hooks/useDelayedBusy/useDelayedBusy';
import type { BusyPhase, LibraryTitle, LibraryTree, TitleFiles } from '@/types';
import {
  clearPickedDetails,
  fetchLibraryTree,
  fetchTitleFiles,
} from '../api/api';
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
  /** A clear's **Busy phase**, on the **Loader timing**. */
  clearing: BusyPhase;
  /**
   * **Clear details** on one title, a one-title **Pick**: `true` once the
   * tree is redrawn from the answer, `false` on any failure, the tree as it
   * was. Settles only once the loader's hold is out. Never rejects.
   */
  clearDetails: (title: LibraryTitle) => Promise<boolean>;
  /** A delete's **Busy phase**, on the **Loader timing**. */
  deleting: BusyPhase;
  /**
   * Whether the last delete failed, raised once its hold is out and cleared
   * by the next confirm.
   */
  deleteFailed: boolean;
  /**
   * Deletes one title over its unchanged `DELETE`: `true` once it is off the
   * tree, with no re-read; `false` for any failure, the tree as it was.
   * Settles only once the loader's hold is out. Never rejects.
   */
  deleteTitle: (title: LibraryTitle) => Promise<boolean>;
}

/**
 * The **Tree memory**: what the view has filtered, opened and paged, kept
 * per history entry so Back finds the tree as it was left.
 */
interface TreeMemory {
  filter: TreeFilter;
  open: ReadonlySet<string>;
  closed: ReadonlySet<string>;
  shown: Readonly<Record<string, number>>;
}

const CLEAN: TreeMemory = {
  filter: NO_FILTER,
  open: new Set(),
  closed: new Set(),
  shown: {},
};

/**
 * Each router's history, its entries' **Tree memory** by `location.key`, as
 * `useRestoredScroll` keeps the scroll: a new visit is a new entry and starts
 * clean. Held for as long as the app runs; never the URL, never
 * `sessionStorage`.
 */
const memories = new WeakMap<object, Map<string, TreeMemory>>();

/** The **Tree memory** of the entry drawn, and its writer. */
function useTreeMemory(): [
  TreeMemory,
  (change: (held: TreeMemory) => TreeMemory) => void,
] {
  const { navigator } = useContext(NavigationContext);
  const { key } = useLocation();
  const entries = memories.get(navigator) ?? new Map<string, TreeMemory>();
  memories.set(navigator, entries);

  const [memory, setMemory] = useState<TreeMemory>(
    () => entries.get(key) ?? CLEAN
  );
  // The writer keeps the entry's memory up to date at once, so a change made
  // as the tree leaves (a search settled on unmount) is kept too.
  const held = useRef(memory);
  const update = useCallback(
    (change: (current: TreeMemory) => TreeMemory) => {
      const next = change(held.current);
      held.current = next;
      entries.set(key, next);
      setMemory(next);
    },
    [entries, key]
  );
  return [memory, update];
}

/**
 * The **Library tree** a host draws: read once on mount (**Blank until it
 * lands**), every row closed on a new visit, and what the view has opened,
 * paged and filtered since, laid out by `libraryTreeView`'s `treeRows` and
 * kept in the **Tree memory**. A root closed under a filter stays closed
 * until the filter changes. A Title folder's **Title files** are read once,
 * when it is first drawn open, and kept while the tree is drawn. One
 * title's Clear redraws the tree from the answer; its Delete takes the title
 * off, each with its in-flight state.
 */
export function useLibraryTree(): LibraryTreeState {
  const [tree, setTree] = useState<LibraryTree | null>(null);
  const [files, setFiles] = useState<Readonly<Record<string, TitleFiles>>>({});
  const asked = useRef(new Set<string>());
  const [memory, update] = useTreeMemory();
  const { filter, open, closed, shown } = memory;
  const { phase: clearing, run: runClear } = useDelayedBusy();
  const { phase: deleting, run: runDelete } = useDelayedBusy();
  const [deleteFailed, setDeleteFailed] = useState(false);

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

  const toggle = useCallback(
    (key: string) => {
      const flip = (set: ReadonlySet<string>) => {
        const next = new Set(set);
        if (!next.delete(key)) {
          next.add(key);
        }
        return next;
      };
      update((held) =>
        isFiltering(held.filter) && key.startsWith('f:')
          ? { ...held, closed: flip(held.closed) }
          : { ...held, open: flip(held.open) }
      );
    },
    [update]
  );

  const showMore = useCallback(
    (key: string, count: number) => {
      update((held) => ({ ...held, shown: { ...held.shown, [key]: count } }));
    },
    [update]
  );

  const changeFilter = useCallback(
    (change: Partial<TreeFilter>) => {
      update((held) => ({
        ...held,
        filter: { ...held.filter, ...change },
        closed: new Set(),
      }));
    },
    [update]
  );

  const clearFilters = useCallback(() => {
    update((held) => ({ ...held, filter: NO_FILTER, closed: new Set() }));
  }, [update]);

  const roots = useMemo(
    () => (tree === null ? [] : tree.folders.map(folderKey)),
    [tree]
  );

  const expandAll = useCallback(() => {
    update((held) => ({
      ...held,
      open: new Set([...held.open, ...roots]),
      closed: new Set(),
    }));
  }, [roots, update]);

  const collapseAll = useCallback(() => {
    update((held) => ({ ...held, open: new Set(), closed: new Set(roots) }));
  }, [roots, update]);

  const rows = useMemo(
    () =>
      tree === null
        ? null
        : treeRows(tree, { open, shown, closed, files }, filter),
    [tree, open, shown, closed, files, filter]
  );

  useEffect(() => {
    for (const row of rows ?? []) {
      if (row.kind !== 'title' || !row.open || asked.current.has(row.key)) {
        continue;
      }
      const { key } = row;
      asked.current.add(key);
      fetchTitleFiles(row.title.kind, row.title.id)
        .then((read) => setFiles((held) => ({ ...held, [key]: read })))
        .catch(() => asked.current.delete(key));
    }
  }, [rows]);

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

  const clearDetails = useCallback(
    async (title: LibraryTitle): Promise<boolean> => {
      try {
        const answer = await runClear(() =>
          clearPickedDetails({
            movieIds: title.kind === 'movie' ? [title.id] : [],
            seriesIds: title.kind === 'series' ? [title.id] : [],
          })
        );
        setTree(answer);
        return true;
      } catch {
        return false;
      }
    },
    [runClear]
  );

  const deleteTitle = useCallback(
    async (title: LibraryTitle): Promise<boolean> => {
      setDeleteFailed(false);
      try {
        await runDelete(() =>
          title.kind === 'movie'
            ? deleteMovie(title.id)
            : deleteSeries(title.id)
        );
        setTree((held) =>
          held === null
            ? held
            : {
                ...held,
                titles: held.titles.filter(
                  (row) => !(row.kind === title.kind && row.id === title.id)
                ),
              }
        );
        return true;
      } catch {
        setDeleteFailed(true);
        return false;
      }
    },
    [runDelete]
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
    clearing,
    clearDetails,
    deleting,
    deleteFailed,
    deleteTitle,
  };
}
