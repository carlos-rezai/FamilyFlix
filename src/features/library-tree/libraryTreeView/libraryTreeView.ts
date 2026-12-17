import type { LibraryTitle, LibraryTree, LibraryTreeFolder } from '@/types';
import { shownRating, toScoreLabel } from '@/utils';

/** What the **Library tree** has opened and paged, each by a row's `key`. */
export interface TreeView {
  /** The keys of the open rows: all collapsed when empty. */
  open: ReadonlySet<string>;
  /** How many Title folders each open root draws, by its key; 25 unset. */
  shown: Readonly<Record<string, number>>;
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
export type TreeRow = FolderTreeRow | TitleTreeRow | MoreTreeRow | NoteTreeRow;

/** Title folders drawn on a root's first opening. */
export const FIRST_PAGE = 25;

/** Title folders each _Show more_ adds. */
export const PAGE = 50;

const counted = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

/** A root's key: its folder id, or _Added in FamilyFlix_'s own. */
const folderKey = (folder: LibraryTreeFolder) =>
  folder.id === null ? 'f:added' : `f:${folder.id}`;

/**
 * Pure: the **Library tree** read and what the view has opened and paged →
 * the rows drawn, top to bottom. Each root a folder row at level 1, each open
 * root its Title folders at level 2 in the read's order: the first 25, then
 * _Show 50 more_ with _N left_ while titles remain. An open root with none is
 * a note row; a tree with no roots is the one note _No Library folders yet._
 */
export function treeRows(tree: LibraryTree, view: TreeView): TreeRow[] {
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

  return tree.folders.flatMap((folder): TreeRow[] => {
    const key = folderKey(folder);
    const titles = byFolder.get(folder.id) ?? [];
    const open = view.open.has(key);
    const row: FolderTreeRow = {
      kind: 'folder',
      key,
      level: 1,
      folder,
      name: folder.id === null ? 'Added in FamilyFlix' : folder.path,
      sub: folder.id === null ? folder.path : null,
      meta: folder.scanned
        ? counted(titles.length, 'title')
        : 'Not scanned yet',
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
    const drawn = titles.slice(0, shown).map(
      (title): TitleTreeRow => ({
        kind: 'title',
        key: `t:${title.kind}:${title.id}`,
        level: 2,
        title,
        open: false,
      })
    );
    const left = titles.length - drawn.length;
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
        next: drawn.length + more,
        label: `Show ${more} more`,
        left: `${left} left`,
      },
    ];
  });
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
