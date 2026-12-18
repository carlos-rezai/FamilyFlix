import { describe, it, expect } from 'vitest';

import type { LibraryTitle, LibraryTree, LibraryTreeFolder } from '@/types';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import { toolbarLabels, treeRows, type TreeRowView } from './libraryTreeView';

/**
 * 85, Library tree, Phase 1 (issue #794): `treeRows(tree, view)`, pure: the
 * **Library tree** read → the rows drawn, top to bottom. Each root a folder row
 * at level 1 (its path, or _Added in FamilyFlix_ over the Managed media
 * directory's path; _N titles_ or _Not scanned yet_; _Can’t be reached right
 * now_), each open root its Title folder rows at level 2 in the read's order (A
 * to Z): the first 25, then a _Show 50 more_ row with _N left_ while titles
 * remain. An open root with none is a note row, _Nothing in this folder._ or,
 * never scanned, _Nothing yet. Scan new folders on Library folders to read
 * it._; a tree with no roots is the one note row _No Library folders yet._ A
 * row's `key` is what `view.open` and `view.shown` hold: all collapsed on an
 * empty `open`.
 */

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';
const MEDIA = 'C:\\FamilyFlix\\media';

function folder(overrides: Partial<LibraryTreeFolder> = {}): LibraryTreeFolder {
  return {
    id: 'f1',
    path: MOVIES,
    reachable: true,
    scanned: true,
    ...overrides,
  };
}

const ADDED = folder({ id: null, path: MEDIA });

/** `count` films under one folder, numbered so they stay A to Z. */
function films(count: number, libraryFolderId: string | null): LibraryTitle[] {
  return Array.from({ length: count }, (_, index) =>
    makeLibraryMovie({
      id: `m${index}`,
      title: `Film ${String(index).padStart(3, '0')}`,
      libraryFolderId,
    })
  );
}

const CLOSED = { open: new Set<string>(), shown: {} };

/** The rows with every folder row of a first pass opened. */
function opened(tree: LibraryTree, shown: Record<string, number> = {}) {
  const keys = treeRows(tree, CLOSED)
    .filter((row) => row.kind === 'folder')
    .map((row) => row.key);
  return treeRows(tree, { open: new Set(keys), shown });
}

const folderRows = (rows: TreeRowView[]) =>
  rows.flatMap((row) => (row.kind === 'folder' ? [row] : []));

const titleNames = (rows: TreeRowView[]) =>
  rows.flatMap((row) => (row.kind === 'title' ? [row.title.title] : []));

describe('treeRows — the roots', () => {
  it('draws one folder row per root, in the read’s order, at level 1', () => {
    const tree: LibraryTree = {
      folders: [folder(), folder({ id: 'f2', path: SERIES }), ADDED],
      titles: films(1, null),
    };

    const rows = treeRows(tree, CLOSED);

    expect(rows.map((row) => [row.kind, row.level])).toEqual([
      ['folder', 1],
      ['folder', 1],
      ['folder', 1],
    ]);
    expect(folderRows(rows).map((row) => row.name)).toEqual([
      MOVIES,
      SERIES,
      'Added in FamilyFlix',
    ]);
  });

  it('draws Added in FamilyFlix over the Managed media directory’s path', () => {
    const rows = treeRows({ folders: [ADDED], titles: films(1, null) }, CLOSED);

    expect(folderRows(rows)[0]).toMatchObject({
      name: 'Added in FamilyFlix',
      sub: MEDIA,
    });
  });

  it('draws a listed folder’s path with nothing under it', () => {
    const rows = treeRows({ folders: [folder()], titles: [] }, CLOSED);

    expect(folderRows(rows)[0]).toMatchObject({ name: MOVIES, sub: null });
  });

  it('counts each root’s titles, one in the singular', () => {
    const tree: LibraryTree = {
      folders: [folder(), folder({ id: 'f2', path: SERIES }), ADDED],
      titles: [
        ...films(3, 'f1'),
        makeLibrarySeries({ id: 's1', libraryFolderId: 'f2' }),
        makeLibraryMovie({ id: 'x1', libraryFolderId: null }),
        makeLibraryMovie({ id: 'x2', libraryFolderId: null }),
      ],
    };

    const rows = treeRows(tree, CLOSED);

    expect(folderRows(rows).map((row) => row.meta)).toEqual([
      '3 titles',
      '1 title',
      '2 titles',
    ]);
  });

  it('says Not scanned yet for a folder no run has read', () => {
    const rows = treeRows(
      { folders: [folder({ scanned: false })], titles: [] },
      CLOSED
    );

    expect(folderRows(rows)[0]?.meta).toBe('Not scanned yet');
  });

  it('warns Can’t be reached right now for an unreachable folder, else nothing', () => {
    const rows = treeRows(
      {
        folders: [
          folder({ reachable: false }),
          folder({ id: 'f2', path: SERIES }),
        ],
        titles: [],
      },
      CLOSED
    );

    expect(folderRows(rows).map((row) => row.warn)).toEqual([
      'Can’t be reached right now',
      null,
    ]);
  });

  it('keys every root apart, Added in FamilyFlix included', () => {
    const rows = treeRows(
      {
        folders: [folder(), folder({ id: 'f2', path: SERIES }), ADDED],
        titles: films(1, null),
      },
      CLOSED
    );

    expect(new Set(rows.map((row) => row.key)).size).toBe(3);
  });
});

describe('treeRows — open state and levels', () => {
  const TREE: LibraryTree = {
    folders: [folder(), folder({ id: 'f2', path: SERIES }), ADDED],
    titles: [
      makeLibraryMovie({ id: 'm1', title: 'Alien', libraryFolderId: 'f1' }),
      makeLibrarySeries({ id: 's1', title: 'Bluey', libraryFolderId: 'f2' }),
      makeLibraryMovie({ id: 'm2', title: 'Coco', libraryFolderId: null }),
      makeLibraryMovie({ id: 'm3', title: 'Heat', libraryFolderId: 'f1' }),
    ],
  };

  it('draws every root closed, and no title, on an empty open set', () => {
    const rows = treeRows(TREE, CLOSED);

    expect(folderRows(rows).map((row) => row.open)).toEqual([
      false,
      false,
      false,
    ]);
    expect(titleNames(rows)).toEqual([]);
  });

  it('opens a root by its key onto its own titles at level 2, in the read’s order', () => {
    const first = folderRows(treeRows(TREE, CLOSED))[0];

    const rows = treeRows(TREE, {
      open: new Set([first?.key ?? '']),
      shown: {},
    });

    expect(rows.map((row) => [row.kind, row.level])).toEqual([
      ['folder', 1],
      ['title', 2],
      ['title', 2],
      ['folder', 1],
      ['folder', 1],
    ]);
    expect(folderRows(rows)[0]?.open).toBe(true);
    expect(titleNames(rows)).toEqual(['Alien', 'Heat']);
  });

  it('places a title with no folder id under Added in FamilyFlix', () => {
    const rows = opened(TREE);

    const added = rows.findIndex(
      (row) => row.kind === 'folder' && row.folder.id === null
    );
    expect(rows[added + 1]).toMatchObject({
      kind: 'title',
      title: expect.objectContaining({ title: 'Coco' }),
    });
  });

  it('draws each title under its own root, every root open', () => {
    const rows = opened(TREE);

    expect(
      rows.map((row) =>
        row.kind === 'folder'
          ? row.name
          : `  ${row.kind === 'title' ? row.title.title : row.kind}`
      )
    ).toEqual([
      MOVIES,
      '  Alien',
      '  Heat',
      SERIES,
      '  Bluey',
      'Added in FamilyFlix',
      '  Coco',
    ]);
  });

  it('draws every title row closed', () => {
    const rows = opened(TREE);

    expect(
      rows.flatMap((row) => (row.kind === 'title' ? [row.open] : []))
    ).toEqual([false, false, false, false]);
  });
});

describe('treeRows — paging', () => {
  const big = (count: number): LibraryTree => ({
    folders: [folder()],
    titles: films(count, 'f1'),
  });

  it('draws the first 25 Title folders, then Show 50 more with N left', () => {
    const rows = opened(big(120));

    expect(titleNames(rows)).toHaveLength(25);
    expect(titleNames(rows)[24]).toBe('Film 024');
    expect(rows.at(-1)).toMatchObject({
      kind: 'more',
      level: 2,
      label: 'Show 50 more',
      left: '95 left',
    });
  });

  it('draws all of a folder of 25, with no Show more row', () => {
    const rows = opened(big(25));

    expect(titleNames(rows)).toHaveLength(25);
    expect(rows.some((row) => row.kind === 'more')).toBe(false);
  });

  it('draws as many as the view has shown for the folder', () => {
    const key = folderRows(treeRows(big(120), CLOSED))[0]?.key ?? '';

    const rows = opened(big(120), { [key]: 75 });

    expect(titleNames(rows)).toHaveLength(75);
    expect(rows.at(-1)).toMatchObject({
      kind: 'more',
      label: 'Show 45 more',
      left: '45 left',
    });
  });

  it('offers only what is left when fewer than 50 remain', () => {
    const rows = opened(big(40));

    expect(rows.at(-1)).toMatchObject({
      kind: 'more',
      label: 'Show 15 more',
      left: '15 left',
    });
  });

  it('draws the last page whole, with no Show more row', () => {
    const key = folderRows(treeRows(big(120), CLOSED))[0]?.key ?? '';

    const rows = opened(big(120), { [key]: 125 });

    expect(titleNames(rows)).toHaveLength(120);
    expect(rows.some((row) => row.kind === 'more')).toBe(false);
  });

  it('pages each folder on its own', () => {
    const tree: LibraryTree = {
      folders: [folder(), folder({ id: 'f2', path: SERIES })],
      titles: [...films(30, 'f1'), ...films(30, 'f2')].map((title, index) => ({
        ...title,
        id: `t${index}`,
      })),
    };
    const key = folderRows(treeRows(tree, CLOSED))[0]?.key ?? '';

    const rows = opened(tree, { [key]: 75 });

    expect(
      rows.flatMap((row) => (row.kind === 'more' ? [row.left] : []))
    ).toEqual(['5 left']);
  });

  it('writes what is left with its separators', () => {
    const rows = opened(big(1475));

    expect(rows.at(-1)).toMatchObject({
      kind: 'more',
      label: 'Show 50 more',
      left: '1,450 left',
    });
  });
});

/**
 * 85, Library tree, the refactor (issue #804): `toolbarLabels(counts)`, pure:
 * the kind pill's three labels and the two chips', each count written with
 * its separators, as the summary writes its own.
 */
describe('toolbarLabels', () => {
  const labels = toolbarLabels({
    all: 10000,
    movies: 9000,
    series: 1000,
    noDetails: 1250,
    unreachable: 0,
  });

  it('writes the kind pill’s labels with their separators', () => {
    expect(labels.kinds).toEqual({
      all: 'All 10,000',
      movie: 'Movies 9,000',
      series: 'Series 1,000',
    });
  });

  it('writes the chips’ labels with their separators', () => {
    expect(labels.noDetails).toBe('No details 1,250');
    expect(labels.unreachable).toBe('Can’t be reached 0');
  });
});

describe('treeRows — the note rows', () => {
  it('draws Nothing in this folder. under an open, scanned, empty folder', () => {
    const rows = opened({ folders: [folder()], titles: [] });

    expect(rows[1]).toMatchObject({
      kind: 'note',
      level: 2,
      text: 'Nothing in this folder.',
    });
  });

  it('draws the scan note under an open folder no run has read', () => {
    const rows = opened({ folders: [folder({ scanned: false })], titles: [] });

    expect(rows[1]).toMatchObject({
      kind: 'note',
      level: 2,
      text: 'Nothing yet. Scan new folders on Library folders to read it.',
    });
  });

  it('draws no note under a closed empty folder', () => {
    const rows = treeRows({ folders: [folder()], titles: [] }, CLOSED);

    expect(rows.map((row) => row.kind)).toEqual(['folder']);
  });

  it('draws No Library folders yet. when there is no root at all', () => {
    const rows = treeRows({ folders: [], titles: [] }, CLOSED);

    expect(rows).toEqual([
      expect.objectContaining({
        kind: 'note',
        level: 1,
        text: 'No Library folders yet.',
      }),
    ]);
  });
});
