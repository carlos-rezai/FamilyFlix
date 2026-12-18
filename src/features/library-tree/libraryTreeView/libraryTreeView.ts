import type {
  LibraryTitle,
  LibraryTree,
  LibraryTreeFolder,
  TitleFiles,
  TitlePick,
  TreeFile,
} from '@/types';
import { shownRating, spellCount, toScoreLabel } from '@/utils';

/** What the **Library tree** has opened and paged, each by a row's `key`. */
export interface TreeView {
  /** The keys of the open rows: all collapsed when empty. */
  open: ReadonlySet<string>;
  /** How many Title folders each open root draws, by its key; 25 unset. */
  shown: Readonly<Record<string, number>>;
  /** The keys of the roots closed under the filter on: drawn closed there. */
  closed?: ReadonlySet<string>;
  /** Each Title folder's **Title files** once read, by its row's key. */
  files?: Readonly<Record<string, TitleFiles>>;
}

/** The kind pill's three: _All_, _Movies_, _Series_. */
export type TreeKind = 'all' | 'movie' | 'series';

/** What the **Library tree**'s toolbar narrows it to. */
export interface TreeFilter {
  /** The settled search, matched in the title alone, case folded. */
  search: string;
  kind: TreeKind;
  /** The genre, at any place in a title's genres; `null` for _All Genres_. */
  genre: string | null;
  /** _No details_: a title whose **Details state** is `none`. */
  noDetails: boolean;
  /** _Can’t be reached_: a title whose linked files can't be read. */
  unreachable: boolean;
}

/** No filter on: every title. */
export const NO_FILTER: TreeFilter = {
  search: '',
  kind: 'all',
  genre: null,
  noDetails: false,
  unreachable: false,
};

/** The searched part of a title, marked in its own case. */
export interface TitleHit {
  before: string;
  match: string;
  after: string;
}

/** The pill's and the chips' counts, over the whole library. */
export interface TreeCounts {
  all: number;
  movies: number;
  series: number;
  noDetails: number;
  unreachable: number;
}

/** A root: a listed **Library folder**, or _Added in FamilyFlix_. */
export interface FolderTreeRow {
  kind: 'folder';
  key: string;
  level: 1;
  folder: LibraryTreeFolder;
  /** Its path, or _Added in FamilyFlix_. */
  name: string;
  /** _Added in FamilyFlix_'s Managed media directory; else `null`. */
  sub: string | null;
  /** _N titles_, or _Not scanned yet_. */
  meta: string;
  /** _Can’t be reached right now_, else `null`. */
  warn: string | null;
  open: boolean;
}

/** A Title folder under its root. */
export interface TitleTreeRow {
  kind: 'title';
  key: string;
  level: 2;
  title: LibraryTitle;
  open: boolean;
  /** The search's place in the title; `null` without a search. */
  hit: TitleHit | null;
}

/** A Season folder under an open series, by the folder it is named for. */
export interface SeasonTreeRow {
  kind: 'season';
  key: string;
  level: 3;
  /** The key of the series' Title folder row. */
  titleKey: string;
  number: number;
  /** Its folder's name. */
  name: string;
  /** _N episodes_. */
  meta: string;
  open: boolean;
}

/** A video or image FamilyFlix holds, under its Title or Season folder. */
export interface FileTreeRow {
  kind: 'file';
  key: string;
  level: 3 | 4;
  file: TreeFile;
}

/** _Show 50 more_, a root's next page of Title folders. */
export interface MoreTreeRow {
  kind: 'more';
  key: string;
  level: 2;
  /** The key of the root it pages. */
  folderKey: string;
  /** How many the root draws once pressed. */
  next: number;
  /** _Show 50 more_, or fewer when fewer are left. */
  label: string;
  /** _N left_. */
  left: string;
}

/** A line of its own: an empty root's, or an empty tree's. */
export interface NoteTreeRow {
  kind: 'note';
  key: string;
  level: 1 | 2;
  text: string;
}

/** One row of the **Library tree**, as drawn top to bottom. */
export type TreeRow =
  | FolderTreeRow
  | TitleTreeRow
  | SeasonTreeRow
  | FileTreeRow
  | MoreTreeRow
  | NoteTreeRow;

/** Title folders drawn on a root's first opening. */
export const FIRST_PAGE = 25;

/** Title folders each _Show more_ adds. */
export const PAGE = 50;

const folded = (search: string) => search.trim().toLowerCase();

/** Whether any part of `filter` is on. */
export function isFiltering(filter: TreeFilter): boolean {
  return (
    folded(filter.search) !== '' ||
    filter.kind !== 'all' ||
    filter.genre !== null ||
    filter.noDetails ||
    filter.unreachable
  );
}

/**
 * Pure: whether `title` passes `filter`: the search in its title alone, case
 * folded; its kind; the genre at any place in its genres; and, either chip
 * on, a title meeting either.
 */
export function matchesFilter(
  title: LibraryTitle,
  filter: TreeFilter
): boolean {
  const search = folded(filter.search);
  if (search !== '' && !title.title.toLowerCase().includes(search)) {
    return false;
  }
  if (filter.kind !== 'all' && title.kind !== filter.kind) {
    return false;
  }
  if (filter.genre !== null && !title.genres.includes(filter.genre)) {
    return false;
  }
  if (filter.noDetails || filter.unreachable) {
    return (
      (filter.noDetails && title.details === 'none') ||
      (filter.unreachable && title.linkedFiles === 'unreachable')
    );
  }
  return true;
}

/** The search's first place in `title`, in the title's own case. */
function titleHit(title: string, search: string): TitleHit | null {
  const term = folded(search);
  const at = term === '' ? -1 : title.toLowerCase().indexOf(term);
  if (at < 0) {
    return null;
  }
  return {
    before: title.slice(0, at),
    match: title.slice(at, at + term.length),
    after: title.slice(at + term.length),
  };
}

/** Pure: the pill's and the chips' counts, over the whole library. */
export function treeCounts(tree: LibraryTree): TreeCounts {
  const counts: TreeCounts = {
    all: 0,
    movies: 0,
    series: 0,
    noDetails: 0,
    unreachable: 0,
  };
  for (const title of tree.titles) {
    counts.all += 1;
    if (title.kind === 'movie') {
      counts.movies += 1;
    } else {
      counts.series += 1;
    }
    if (title.details === 'none') {
      counts.noDetails += 1;
    }
    if (title.linkedFiles === 'unreachable') {
      counts.unreachable += 1;
    }
  }
  return counts;
}

/** The kind pill's and the chips' labels, each count with its separators. */
export interface ToolbarLabels {
  /** _All 10,000_, _Movies 9,000_, _Series 1,000_. */
  kinds: Record<TreeKind, string>;
  /** _No details 1,250_. */
  noDetails: string;
  /** _Can’t be reached 3_. */
  unreachable: string;
}

const labelled = (label: string, count: number) =>
  `${label} ${count.toLocaleString('en-US')}`;

/** Pure: the toolbar's counts → the kind pill's and the chips' labels. */
export function toolbarLabels(counts: TreeCounts): ToolbarLabels {
  return {
    kinds: {
      all: labelled('All', counts.all),
      movie: labelled('Movies', counts.movies),
      series: labelled('Series', counts.series),
    },
    noDetails: labelled('No details', counts.noDetails),
    unreachable: labelled('Can’t be reached', counts.unreachable),
  };
}

/** Pure: every genre a held title has, once each, A to Z. */
export function treeGenres(tree: LibraryTree): string[] {
  const genres = new Set(tree.titles.flatMap((title) => title.genres));
  return [...genres].sort((a, b) => a.localeCompare(b));
}

/**
 * Pure: the toolbar's summary: _37 of 1,439 titles_ under a filter, else
 * _1,439 titles in 7 folders_, the listed Library folders alone.
 */
export function treeSummary(tree: LibraryTree, filter: TreeFilter): string {
  const total = tree.titles.length;
  if (isFiltering(filter)) {
    const matches = tree.titles.filter((title) =>
      matchesFilter(title, filter)
    ).length;
    return `${matches.toLocaleString('en-US')} of ${spellCount(total, 'title')}`;
  }
  const folders = tree.folders.filter((folder) => folder.id !== null).length;
  return `${spellCount(total, 'title')} in ${spellCount(folders, 'folder')}`;
}

/** A root's key: its folder id, or _Added in FamilyFlix_'s own. */
export const folderKey = (folder: LibraryTreeFolder): string =>
  folder.id === null ? 'f:added' : `f:${folder.id}`;

/** A Title folder row's key: its kind and id. */
export const titleRowKey = (title: LibraryTitle): string =>
  `t:${title.kind}:${title.id}`;

/** The file rows under a folder row, each keyed under it by place. */
const fileRows = (
  parent: string,
  level: 3 | 4,
  files: readonly TreeFile[]
): FileTreeRow[] =>
  files.map((file, index) => ({
    kind: 'file',
    key: `x:${parent}:${index}`,
    level,
    file,
  }));

/**
 * An open Title folder's rows once its files have landed: its file rows,
 * then a series' Season folders, each open one's episodes under it.
 */
function titleChildren(
  row: TitleTreeRow,
  view: TreeView
): (FileTreeRow | SeasonTreeRow)[] {
  const read = view.files?.[row.key];
  if (!row.open || read === undefined) {
    return [];
  }
  return [
    ...fileRows(row.key, 3, read.files),
    ...read.seasons.flatMap((season) => {
      const key = `s:${row.title.id}:${season.number}`;
      const open = view.open.has(key);
      const seasonRow: SeasonTreeRow = {
        kind: 'season',
        key,
        level: 3,
        titleKey: row.key,
        number: season.number,
        name: season.folder,
        meta: spellCount(season.files.length, 'episode'),
        open,
      };
      return open
        ? [seasonRow, ...fileRows(key, 4, season.files)]
        : [seasonRow];
    }),
  ];
}

/**
 * Pure: the **Library tree** read and what the view has opened and paged →
 * the rows drawn, top to bottom. Each root a folder row at level 1, each open
 * root its Title folders at level 2 in the read's order: the first 25, then
 * _Show 50 more_ with _N left_ while titles remain. An open root with none is
 * a note row; a tree with no roots is the one note _No Library folders yet._
 *
 * Under a filter only matches are drawn and paged, each its hit marked;
 * a root without one hides and a root with one is drawn open unless closed
 * under the filter, its count _12 of 530 titles_. Nothing matching is the
 * one note _No titles match. Clear the filters to see every folder._
 */
export function treeRows(
  tree: LibraryTree,
  view: TreeView,
  filter: TreeFilter = NO_FILTER
): TreeRow[] {
  if (tree.folders.length === 0) {
    return [
      {
        kind: 'note',
        key: 'n:none',
        level: 1,
        text: 'No Library folders yet.',
      },
    ];
  }

  const byFolder = new Map<string | null, LibraryTitle[]>();
  for (const title of tree.titles) {
    const held = byFolder.get(title.libraryFolderId) ?? [];
    held.push(title);
    byFolder.set(title.libraryFolderId, held);
  }

  const filtering = isFiltering(filter);
  const rows = tree.folders.flatMap((folder): TreeRow[] => {
    const key = folderKey(folder);
    const whole = byFolder.get(folder.id) ?? [];
    const titles = filtering
      ? whole.filter((title) => matchesFilter(title, filter))
      : whole;
    if (filtering && titles.length === 0) {
      return [];
    }
    const open = filtering
      ? !(view.closed?.has(key) ?? false)
      : view.open.has(key);
    const row: FolderTreeRow = {
      kind: 'folder',
      key,
      level: 1,
      folder,
      name: folder.id === null ? 'Added in FamilyFlix' : folder.path,
      sub: folder.id === null ? folder.path : null,
      meta: !folder.scanned
        ? 'Not scanned yet'
        : filtering
          ? `${titles.length.toLocaleString('en-US')} of ${spellCount(whole.length, 'title')}`
          : spellCount(titles.length, 'title'),
      warn: folder.reachable ? null : 'Can’t be reached right now',
      open,
    };
    if (!open) {
      return [row];
    }
    if (titles.length === 0) {
      return [
        row,
        {
          kind: 'note',
          key: `n:${key}`,
          level: 2,
          text: folder.scanned
            ? 'Nothing in this folder.'
            : 'Nothing yet. Scan new folders on Library folders to read it.',
        },
      ];
    }

    const shown = view.shown[key] ?? FIRST_PAGE;
    const paged = titles.slice(0, shown);
    const drawn = paged.flatMap((title) => {
      const titleRow: TitleTreeRow = {
        kind: 'title',
        key: titleRowKey(title),
        level: 2,
        title,
        open: view.open.has(titleRowKey(title)),
        hit: titleHit(title.title, filter.search),
      };
      return [titleRow, ...titleChildren(titleRow, view)];
    });
    const left = titles.length - paged.length;
    if (left <= 0) {
      return [row, ...drawn];
    }
    const more = Math.min(PAGE, left);
    return [
      row,
      ...drawn,
      {
        kind: 'more',
        key: `m:${key}`,
        level: 2,
        folderKey: key,
        next: paged.length + more,
        label: `Show ${more} more`,
        left: spellCount(left, 'left', 'left'),
      },
    ];
  });

  if (filtering && rows.length === 0) {
    return [
      {
        kind: 'note',
        key: 'n:none',
        level: 1,
        text: 'No titles match. Clear the filters to see every folder.',
      },
    ];
  }
  return rows;
}

/**
 * Pure: a Title folder row's rating, the **Shown rating**'s **Score label**
 * (`7.4`), or `null` for none, which draws no star.
 */
export function titleRating(
  title: LibraryTitle,
  tmdbRatings: boolean
): string | null {
  const shown = shownRating(title.rating, title.tmdbScore, tmdbRatings);
  return shown === null ? null : toScoreLabel(shown.points * 10);
}

/**
 * What a key press on the **Library tree** does: move the focus, or
 * open or close a row.
 */
export type TreeKeyMove = { focus: string } | { toggle: string };

/** Whether a row takes the roving focus: every row but a note. */
export const takesFocus = (row: TreeRow): boolean => row.kind !== 'note';

/**
 * Pure: the rows drawn, the key of the row holding the roving focus and the
 * key pressed → what the press does; `null` for nothing (an edge, a row with
 * nothing to open, a row that takes no focus).
 */
export function treeKeyMove(
  rows: readonly TreeRow[],
  from: string,
  key: string
): TreeKeyMove | null {
  const at = rows.findIndex((row) => row.key === from);
  if (at < 0 || !takesFocus(rows[at])) {
    return null;
  }
  const row = rows[at];
  const focusable = rows.filter(takesFocus);
  const place = focusable.indexOf(row);
  const focus = (target: TreeRow | undefined) =>
    target === undefined || target === row ? null : { focus: target.key };

  switch (key) {
    case 'ArrowDown':
      return focus(focusable[place + 1]);
    case 'ArrowUp':
      return focus(focusable[place - 1]);
    case 'Home':
      return focus(focusable[0]);
    case 'End':
      return focus(focusable[focusable.length - 1]);
    case 'ArrowRight': {
      if (
        row.kind !== 'folder' &&
        row.kind !== 'title' &&
        row.kind !== 'season'
      ) {
        return null;
      }
      if (!row.open) {
        return { toggle: row.key };
      }
      const child = rows[at + 1];
      return child !== undefined && child.level > row.level && takesFocus(child)
        ? { focus: child.key }
        : null;
    }
    case 'ArrowLeft': {
      if (
        row.kind === 'folder' ||
        row.kind === 'title' ||
        row.kind === 'season'
      ) {
        if (row.open) {
          return { toggle: row.key };
        }
        if (row.kind === 'folder') {
          return null;
        }
      }
      for (let index = at - 1; index >= 0; index -= 1) {
        if (rows[index].level < row.level) {
          return { focus: rows[index].key };
        }
      }
      return null;
    }
    default:
      return null;
  }
}

/** Whether `pick` holds `title`, by its table. */
export const isPicked = (title: LibraryTitle, pick: TitlePick): boolean =>
  (title.kind === 'movie' ? pick.movieIds : pick.seriesIds).includes(title.id);

/** A root's titles that match `filter`. */
const matchingIn = (
  tree: LibraryTree,
  filter: TreeFilter,
  folder: LibraryTreeFolder
): LibraryTitle[] =>
  tree.titles.filter(
    (title) =>
      title.libraryFolderId === folder.id && matchesFilter(title, filter)
  );

/**
 * Pure: a root's tri-state tick over its titles that match `filter`: `true`
 * when every one is picked, `false` when none is, `'mixed'` between.
 */
export function folderTick(
  tree: LibraryTree,
  filter: TreeFilter,
  folder: LibraryTreeFolder,
  pick: TitlePick
): boolean | 'mixed' {
  const titles = matchingIn(tree, filter, folder);
  const picked = titles.filter((title) => isPicked(title, pick)).length;
  if (picked === 0) {
    return false;
  }
  return picked === titles.length ? true : 'mixed';
}

/**
 * Pure: the Pick after a root's tick is pressed: every matching title picked,
 * or, when all already were, every matching title let go. Every other pick
 * keeps its place.
 */
export function tickFolder(
  tree: LibraryTree,
  filter: TreeFilter,
  folder: LibraryTreeFolder,
  pick: TitlePick
): TitlePick {
  const titles = matchingIn(tree, filter, folder);
  const release = folderTick(tree, filter, folder, pick) === true;
  const movies = new Set(pick.movieIds);
  const series = new Set(pick.seriesIds);
  for (const title of titles) {
    const ids = title.kind === 'movie' ? movies : series;
    if (release) {
      ids.delete(title.id);
    } else {
      ids.add(title.id);
    }
  }
  return { movieIds: [...movies], seriesIds: [...series] };
}

/** Pure: the Pick after one title's tick is pressed. */
export function tickTitle(title: LibraryTitle, pick: TitlePick): TitlePick {
  const key = title.kind === 'movie' ? 'movieIds' : 'seriesIds';
  const ids = pick[key];
  return {
    ...pick,
    [key]: ids.includes(title.id)
      ? ids.filter((id) => id !== title.id)
      : [...ids, title.id],
  };
}

/** Pure: the titles the tree holds that `pick` picks, in the tree's order. */
export const pickedTitles = (
  tree: LibraryTree,
  pick: TitlePick
): LibraryTitle[] => tree.titles.filter((title) => isPicked(title, pick));

/** The **Bulk bar**'s words. */
export interface BulkBarView {
  /** _37 titles picked_. */
  count: string;
  /** _31 movies · 6 series_, either alone when the other is none. */
  detail: string;
  /** _Clear details_ off: every picked title has _No details_. */
  clearDisabled: boolean;
}

/** Pure: the **Bulk bar**'s words over the picked titles the tree holds. */
export function bulkBarView(tree: LibraryTree, pick: TitlePick): BulkBarView {
  const titles = pickedTitles(tree, pick);
  const movies = titles.filter((title) => title.kind === 'movie').length;
  const series = titles.length - movies;
  const parts = [
    ...(movies > 0 ? [spellCount(movies, 'movie')] : []),
    ...(series > 0 ? [`${series.toLocaleString('en-US')} series`] : []),
  ];
  return {
    count: `${spellCount(titles.length, 'title')} picked`,
    detail: parts.join(' · '),
    clearDisabled: titles.every((title) => title.details === 'none'),
  };
}

/** Nothing picked. */
export const NO_PICK: TitlePick = { movieIds: [], seriesIds: [] };

/** Pure: titles → the **Pick** of them, split by table. */
export const pickOf = (titles: readonly LibraryTitle[]): TitlePick => ({
  movieIds: titles.flatMap((title) =>
    title.kind === 'movie' ? [title.id] : []
  ),
  seriesIds: titles.flatMap((title) =>
    title.kind === 'series' ? [title.id] : []
  ),
});

/** A row's tick under **Select**: its state and its accessible name. */
export interface RowTick {
  checked: boolean | 'mixed';
  label: string;
}

/**
 * Pure: the ticks of the rows drawn under **Select**, by row key: a root
 * with a matching title ticks over them, _Pick all 3 titles in D:\Movies_;
 * a Title folder row ticks its title, _Pick “Heat”_. No other row has one.
 */
export function rowTicks(
  tree: LibraryTree,
  filter: TreeFilter,
  rows: readonly TreeRow[],
  pick: TitlePick
): Record<string, RowTick> {
  const ticks: Record<string, RowTick> = {};
  for (const row of rows) {
    if (row.kind === 'folder') {
      const count = matchingIn(tree, filter, row.folder).length;
      if (count > 0) {
        ticks[row.key] = {
          checked: folderTick(tree, filter, row.folder, pick),
          label: `Pick all ${count} titles in ${row.folder.path}`,
        };
      }
    } else if (row.kind === 'title') {
      ticks[row.key] = {
        checked: isPicked(row.title, pick),
        label: `Pick “${row.title.title}”`,
      };
    }
  }
  return ticks;
}
