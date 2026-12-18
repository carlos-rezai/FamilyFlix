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
import type {
  BusyPhase,
  LibraryTitle,
  LibraryTree,
  LibraryTreeFolder,
  TitleFiles,
  TitlePick,
} from '@/types';
import {
  NO_PICK,
  pickOf,
  pickedTitles,
  tickTitle as tickedTitle,
} from '@/utils';
import {
  clearPickedDetails,
  deletePickedTitles,
  fetchLibraryTree,
  fetchTitleFiles,
} from '../api/api';
import {
  NO_FILTER,
  bulkBarView,
  folderKey,
  isFiltering,
  rowTicks,
  tickFolder as tickedFolder,
  treeCounts,
  treeGenres,
  treeRows,
  treeSummary,
  type BulkBarView,
  type RowTick,
  type TreeCounts,
  type TreeFilter,
  type TreeRowView,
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
  rows: TreeRowView[] | null;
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
  /** Whether **Select** is on. */
  selecting: boolean;
  /** _Select_ / _Done_: turns Select on, or off with the **Pick** dropped. */
  toggleSelect: () => void;
  /** Each drawn row's tick under Select, by its key; `null` off Select. */
  ticks: Readonly<Record<string, RowTick>> | null;
  /** A Title folder row's tick pressed. */
  tickTitle: (title: LibraryTitle) => void;
  /** A root's tick pressed: its matching titles picked, or let go. */
  tickFolder: (folder: LibraryTreeFolder) => void;
  /** _Clear selection_: the **Pick** dropped, Select staying on. */
  clearPick: () => void;
  /** The picked titles the tree holds, in its order. */
  picked: LibraryTitle[];
  /** The **Bulk bar**'s words, `null` while it isn't drawn. */
  bulk: BulkBarView | null;
  /** A clear's **Busy phase**, on the **Loader timing**. */
  clearing: BusyPhase;
  /**
   * **Clear details** on titles, one title a one-title **Pick**: `true` once
   * the tree is redrawn from the answer, `false` on any failure, the tree as
   * it was. Settles only once the loader's hold is out. Never rejects.
   */
  clearDetails: (titles: readonly LibraryTitle[]) => Promise<boolean>;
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
  /**
   * The bulk **Delete** of the picked titles: `true` once the tree is redrawn
   * from the answer, the deleted titles off the **Pick**; `false` for any
   * failure. Settles only once the loader's hold is out. Never rejects.
   */
  deleteTitles: (titles: readonly LibraryTitle[]) => Promise<boolean>;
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
 * A **Pick** its host holds, `pick` mode's: drawn as handed, each change
 * handed to `onPick`.
 */
export interface HeldPick {
  pick: TitlePick;
  onPick: (pick: TitlePick) => void;
}

/**
 * The **Library tree** a host draws: read once on mount (**Blank until it
 * lands**), every row closed on a new visit, and what the view has opened,
 * paged and filtered since, laid out by `libraryTreeView`'s `treeRows` and
 * kept in the **Tree memory**. A root closed under a filter stays closed
 * until the filter changes. A Title folder's **Title files** are read once,
 * when it is first drawn open, and kept while the tree is drawn. **Select**
 * and its **Pick** are kept in the memory too, the Pick dropping what a
 * Delete took. A Clear, of one title or a Pick, redraws the tree from the
 * answer; one title's Delete takes it off, a Pick's redraws from the answer,
 * each with its in-flight state. Handed a {@link HeldPick}, it ticks from
 * arrival and draws the host's **Pick**, keeping none of its own.
 */
export function useLibraryTree(held?: HeldPick): LibraryTreeState {
  const [tree, setTree] = useState<LibraryTree | null>(null);
  const [files, setFiles] = useState<Readonly<Record<string, TitleFiles>>>({});
  const asked = useRef(new Set<string>());
  const [memory, updateMemory] = useTreeMemory();
  const { filter, open, closed, shown } = memory;
  const selecting = held !== undefined || memory.selecting;
  const pick = held?.pick ?? memory.pick;
  const hostPick = held?.pick;
  const onPick = held?.onPick;
  // A host holding the Pick is handed each Pick a change would make; the
  // tree keeps none of its own.
  const update = useCallback(
    (change: (current: TreeMemory) => TreeMemory) => {
      if (hostPick === undefined || onPick === undefined) {
        updateMemory(change);
        return;
      }
      let next: TitlePick = hostPick;
      updateMemory((current) => {
        const changed = change({ ...current, pick: hostPick });
        next = changed.pick;
        return { ...changed, pick: current.pick };
      });
      if (next !== hostPick) {
        onPick(next);
      }
    },
    [hostPick, onPick, updateMemory]
  );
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

  const ticks = useMemo(
    () =>
      tree === null || rows === null || !selecting
        ? null
        : rowTicks(tree, filter, rows, pick),
    [tree, rows, selecting, filter, pick]
  );

  const picked = useMemo(
    () => (tree === null ? [] : pickedTitles(tree, pick)),
    [tree, pick]
  );

  const bulk = useMemo(
    () =>
      tree === null || !selecting || picked.length === 0
        ? null
        : bulkBarView(tree, pick),
    [tree, selecting, picked, pick]
  );

  const toggleSelect = useCallback(() => {
    update((held) => ({ ...held, selecting: !held.selecting, pick: NO_PICK }));
  }, [update]);

  const clearPick = useCallback(() => {
    update((held) => ({ ...held, pick: NO_PICK }));
  }, [update]);

  const tickTitle = useCallback(
    (title: LibraryTitle) => {
      update((held) => ({ ...held, pick: tickedTitle(title, held.pick) }));
    },
    [update]
  );

  const tickFolder = useCallback(
    (folder: LibraryTreeFolder) => {
      if (tree === null) {
        return;
      }
      update((held) => ({
        ...held,
        pick: tickedFolder(tree, held.filter, folder, held.pick),
      }));
    },
    [tree, update]
  );

  /** The tree redrawn from an answer, the **Pick** kept to what it holds. */
  const redraw = useCallback(
    (answer: LibraryTree) => {
      setTree(answer);
      update((held) => ({
        ...held,
        pick: pickOf(pickedTitles(answer, held.pick)),
      }));
    },
    [update]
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

  const clearDetails = useCallback(
    async (titles: readonly LibraryTitle[]): Promise<boolean> => {
      try {
        const answer = await runClear(() => clearPickedDetails(pickOf(titles)));
        redraw(answer);
        return true;
      } catch {
        return false;
      }
    },
    [runClear, redraw]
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

  const deleteTitles = useCallback(
    async (titles: readonly LibraryTitle[]): Promise<boolean> => {
      setDeleteFailed(false);
      try {
        const answer = await runDelete(() =>
          deletePickedTitles(pickOf(titles))
        );
        redraw(answer);
        return true;
      } catch {
        setDeleteFailed(true);
        return false;
      }
    },
    [runDelete, redraw]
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
    selecting,
    toggleSelect,
    ticks,
    tickTitle,
    tickFolder,
    clearPick,
    picked,
    bulk,
    clearing,
    clearDetails,
    deleting,
    deleteFailed,
    deleteTitle,
    deleteTitles,
  };
}
