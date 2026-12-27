import { describe, it, expect } from 'vitest';

import type { LibraryTitle, LibraryTree, LibraryTreeFolder } from '@/types';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import {
  NO_FILTER,
  isFiltering,
  matchesFilter,
  placedTree,
  treeCounts,
  treeGenres,
  treeRows,
  treeSummary,
  type TreeFilter,
  type TreeRowView,
} from './libraryTreeView';

/**
 * 85, Library tree, Phase 2 (issue #795): `libraryTreeView`'s filter, pure. A
 * `TreeFilter` holds the settled search (the title alone, case folded), the
 * kind (_All_ / _Movies_ / _Series_), the genre (`null` for _All Genres_;
 * matched at any place in a title's genres, the household's _First genre only_
 * switch aside; a title with no genres never matches) and the two chips, _No
 * details_ and _Can’t be reached_, which match a title meeting either.
 * `NO_FILTER` is none of it.
 *
 * `treeRows(tree, view, filter)`: under a filter every root with no match is
 * hidden and every root with one is drawn open, unless its key is in
 * `view.closed` (closed under that filter); its count reads _12 of 530
 * titles_ and only its matches are drawn, the hit marked in each title. With
 * nothing matching, the one note _No titles match. Clear the filters to see
 * every folder._
 *
 * `treeCounts` counts the whole library for the pill and the chips;
 * `treeGenres` lists every held genre A to Z; `treeSummary` reads _37 of
 * 1,439 titles_ under a filter, else _1,439 titles in 7 folders_.
 */

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';
const KIDS = 'F:\\Kids';

function folder(overrides: Partial<LibraryTreeFolder> = {}): LibraryTreeFolder {
  return {
    id: 'f1',
    path: MOVIES,
    reachable: true,
    scanned: true,
    ...overrides,
  };
}

const KIDS_ROOT = folder({ id: 'f9', path: KIDS });

/** A filter with only `overrides` on. */
const filter = (overrides: Partial<TreeFilter>): TreeFilter => ({
  ...NO_FILTER,
  ...overrides,
});

/** `count` films under one folder, numbered so they stay A to Z. */
function films(
  count: number,
  libraryFolderId: string | null,
  prefix = 'Film'
): LibraryTitle[] {
  return Array.from({ length: count }, (_, index) =>
    makeLibraryMovie({
      id: `${prefix}${index}`,
      title: `${prefix} ${String(index).padStart(4, '0')}`,
      libraryFolderId,
    })
  );
}

const CLOSED = { open: new Set<string>(), shown: {} };

const folderRows = (rows: TreeRowView[]) =>
  rows.flatMap((row) => (row.kind === 'folder' ? [row] : []));

const titleRows = (rows: TreeRowView[]) =>
  rows.flatMap((row) => (row.kind === 'title' ? [row] : []));

const titleNames = (rows: TreeRowView[]) =>
  titleRows(rows).map((row) => row.title.title);

const LIBRARY: LibraryTree = {
  folders: [folder(), folder({ id: 'f2', path: SERIES }), KIDS_ROOT],
  titles: [
    makeLibrarySeries({
      id: 's1',
      title: 'Bluey',
      libraryFolderId: 'f2',
      genres: ['Animation', 'Family'],
    }),
    makeLibraryMovie({
      id: 'm1',
      title: 'Coco',
      libraryFolderId: 'f9',
      genres: ['Animation', 'Music'],
      details: 'none',
    }),
    makeLibraryMovie({
      id: 'm2',
      title: 'Die Hard',
      libraryFolderId: 'f1',
      genres: ['Action', 'Thriller'],
      linkedFiles: 'unreachable',
    }),
    makeLibraryMovie({
      id: 'm4',
      title: 'Hardware',
      libraryFolderId: 'f1',
      genres: [],
    }),
    makeLibraryMovie({
      id: 'm3',
      title: 'Heat',
      libraryFolderId: 'f1',
      genres: ['Crime', 'Western'],
    }),
  ],
};

const title = (id: string) => {
  const found = LIBRARY.titles.find((held) => held.id === id);
  if (found === undefined) {
    throw new Error(`no title ${id}`);
  }
  return found;
};

describe('isFiltering', () => {
  it('is off for NO_FILTER', () => {
    expect(isFiltering(NO_FILTER)).toBe(false);
  });

  it('is on for a search, a kind, a genre or either chip', () => {
    expect(isFiltering(filter({ search: 'co' }))).toBe(true);
    expect(isFiltering(filter({ kind: 'movie' }))).toBe(true);
    expect(isFiltering(filter({ kind: 'series' }))).toBe(true);
    expect(isFiltering(filter({ genre: 'Western' }))).toBe(true);
    expect(isFiltering(filter({ noDetails: true }))).toBe(true);
    expect(isFiltering(filter({ unreachable: true }))).toBe(true);
  });
});

describe('matchesFilter — the search', () => {
  it('matches every title under NO_FILTER', () => {
    expect(LIBRARY.titles.every((held) => matchesFilter(held, NO_FILTER))).toBe(
      true
    );
  });

  it('matches the title alone, anywhere in it', () => {
    expect(matchesFilter(title('m2'), filter({ search: 'Hard' }))).toBe(true);
    expect(matchesFilter(title('m4'), filter({ search: 'Hard' }))).toBe(true);
    expect(matchesFilter(title('m3'), filter({ search: 'Hard' }))).toBe(false);
  });

  it('folds case both ways', () => {
    expect(matchesFilter(title('m2'), filter({ search: 'die hard' }))).toBe(
      true
    );
    expect(matchesFilter(title('m1'), filter({ search: 'COCO' }))).toBe(true);
  });

  it('reads nothing but the title: not its folder name, genres or year', () => {
    const film = makeLibraryMovie({
      title: 'Heat',
      folderName: 'Wild West (1995)',
      genres: ['Western'],
      year: 1995,
    });

    expect(matchesFilter(film, filter({ search: 'west' }))).toBe(false);
    expect(matchesFilter(film, filter({ search: '1995' }))).toBe(false);
  });
});

describe('matchesFilter — the kind', () => {
  it('keeps only films under Movies, only shows under Series', () => {
    expect(matchesFilter(title('m1'), filter({ kind: 'movie' }))).toBe(true);
    expect(matchesFilter(title('s1'), filter({ kind: 'movie' }))).toBe(false);
    expect(matchesFilter(title('s1'), filter({ kind: 'series' }))).toBe(true);
    expect(matchesFilter(title('m1'), filter({ kind: 'series' }))).toBe(false);
  });
});

describe('matchesFilter — the genre', () => {
  it('matches a title holding the genre first', () => {
    expect(matchesFilter(title('m3'), filter({ genre: 'Crime' }))).toBe(true);
  });

  it('matches a title holding the genre at any place, not only first', () => {
    expect(matchesFilter(title('m3'), filter({ genre: 'Western' }))).toBe(true);
    expect(matchesFilter(title('s1'), filter({ genre: 'Family' }))).toBe(true);
  });

  it('matches no title without the genre', () => {
    expect(matchesFilter(title('m2'), filter({ genre: 'Western' }))).toBe(
      false
    );
  });

  it('never matches a title with no genres', () => {
    expect(matchesFilter(title('m4'), filter({ genre: 'Western' }))).toBe(
      false
    );
  });
});

describe('matchesFilter — the chips', () => {
  it('keeps the titles with no details under No details', () => {
    const noDetails = filter({ noDetails: true });

    expect(matchesFilter(title('m1'), noDetails)).toBe(true);
    expect(matchesFilter(title('m3'), noDetails)).toBe(false);
  });

  it('keeps the titles that can’t be reached under Can’t be reached', () => {
    const unreachable = filter({ unreachable: true });

    expect(matchesFilter(title('m2'), unreachable)).toBe(true);
    expect(matchesFilter(title('m3'), unreachable)).toBe(false);
  });

  it('keeps a title meeting either chip when both are on', () => {
    const both = filter({ noDetails: true, unreachable: true });

    expect(matchesFilter(title('m1'), both)).toBe(true);
    expect(matchesFilter(title('m2'), both)).toBe(true);
    expect(matchesFilter(title('m3'), both)).toBe(false);
  });

  it('still holds every other part of the filter alongside the chips', () => {
    const both = filter({ noDetails: true, unreachable: true, kind: 'series' });

    expect(matchesFilter(title('m1'), both)).toBe(false);
    expect(matchesFilter(title('m2'), both)).toBe(false);
  });
});

describe('treeRows — under a filter', () => {
  it('draws every root and every title, marking nothing, under NO_FILTER', () => {
    const view = {
      open: new Set(['f:f1', 'f:f2', 'f:f9']),
      shown: {},
    };

    const rows = treeRows(LIBRARY, view, NO_FILTER);

    expect(folderRows(rows)).toHaveLength(3);
    expect(titleRows(rows).map((row) => [row.title.title, row.hit])).toEqual([
      ['Die Hard', null],
      ['Hardware', null],
      ['Heat', null],
      ['Bluey', null],
      ['Coco', null],
    ]);
  });

  it('hides every root with no match', () => {
    const rows = treeRows(LIBRARY, CLOSED, filter({ search: 'hard' }));

    expect(folderRows(rows).map((row) => row.name)).toEqual([MOVIES]);
  });

  it('opens every root with a match, on an empty open set, onto its matches alone', () => {
    const rows = treeRows(LIBRARY, CLOSED, filter({ kind: 'movie' }));

    expect(folderRows(rows).map((row) => [row.name, row.open])).toEqual([
      [MOVIES, true],
      [KIDS, true],
    ]);
    expect(titleNames(rows)).toEqual(['Die Hard', 'Hardware', 'Heat', 'Coco']);
  });

  it('keeps a root closed under the filter closed', () => {
    const rows = treeRows(
      LIBRARY,
      { ...CLOSED, closed: new Set(['f:f1']) },
      filter({ kind: 'movie' })
    );

    expect(folderRows(rows).map((row) => [row.name, row.open])).toEqual([
      [MOVIES, false],
      [KIDS, true],
    ]);
    expect(titleNames(rows)).toEqual(['Coco']);

    const unfiltered = treeRows(
      LIBRARY,
      { open: new Set(['f:f1']), shown: {}, closed: new Set(['f:f1']) },
      NO_FILTER
    );
    expect(folderRows(unfiltered)[0]).toMatchObject({
      name: MOVIES,
      open: true,
    });
  });

  it('counts a root’s matches of its whole', () => {
    const tree: LibraryTree = {
      folders: [folder()],
      titles: [...films(12, 'f1', 'Match'), ...films(518, 'f1', 'Other')],
    };

    const rows = treeRows(tree, CLOSED, filter({ search: 'match' }));

    expect(folderRows(rows)[0].meta).toBe('12 of 530 titles');
  });

  it('pages a root’s matches, not its whole', () => {
    const tree: LibraryTree = {
      folders: [folder()],
      titles: [...films(30, 'f1', 'Match'), ...films(100, 'f1', 'Other')],
    };

    const rows = treeRows(tree, CLOSED, filter({ search: 'match' }));

    expect(titleRows(rows)).toHaveLength(25);
    expect(rows.at(-1)).toMatchObject({
      kind: 'more',
      label: 'Show 5 more',
      left: '5 left',
    });
  });

  it('draws the one note No titles match. when nothing matches', () => {
    const rows = treeRows(LIBRARY, CLOSED, filter({ search: 'zzz' }));

    expect(rows).toEqual([
      expect.objectContaining({
        kind: 'note',
        level: 1,
        text: 'No titles match. Clear the filters to see every folder.',
      }),
    ]);
  });
});

describe('treeRows — the hit', () => {
  it('marks the searched part of the title, in its own case', () => {
    const rows = treeRows(LIBRARY, CLOSED, filter({ search: 'HARD' }));
    const dieHard = titleRows(rows).find((row) => row.title.id === 'm2');

    expect(dieHard?.hit).toEqual({
      before: 'Die ',
      match: 'Hard',
      after: '',
    });
  });

  it('marks the first place the search falls', () => {
    const rows = treeRows(LIBRARY, CLOSED, filter({ search: 'co' }));
    const coco = titleRows(rows).find((row) => row.title.id === 'm1');

    expect(coco?.hit).toEqual({ before: '', match: 'Co', after: 'co' });
  });

  it('marks nothing without a search', () => {
    const rows = treeRows(LIBRARY, CLOSED, filter({ kind: 'movie' }));

    expect(titleRows(rows).map((row) => row.hit)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('placedTree', () => {
  it('drops a title in no listed folder, which no root would draw', () => {
    const copied = makeLibraryMovie({ id: 'x1', libraryFolderId: null });

    expect(
      placedTree({ ...LIBRARY, titles: [...LIBRARY.titles, copied] })
    ).toEqual(LIBRARY);
  });
});

describe('treeCounts', () => {
  it('counts the whole library for the pill and the chips', () => {
    expect(treeCounts(LIBRARY)).toEqual({
      all: 5,
      movies: 4,
      series: 1,
      noDetails: 1,
      unreachable: 1,
    });
  });
});

describe('treeGenres', () => {
  it('lists every genre a held title has, once each, A to Z', () => {
    expect(treeGenres(LIBRARY)).toEqual([
      'Action',
      'Animation',
      'Crime',
      'Family',
      'Music',
      'Thriller',
      'Western',
    ]);
  });

  it('lists none for a library without genres', () => {
    expect(
      treeGenres({ folders: [KIDS_ROOT], titles: films(2, 'f9') })
    ).toEqual([]);
  });
});

describe('treeSummary', () => {
  /** 1,439 titles over seven listed folders. */
  const HOUSEHOLD: LibraryTree = {
    folders: Array.from({ length: 7 }, (_, index) =>
      folder({ id: `f${index}`, path: `D:\\Folder ${index}` })
    ),
    titles: [
      ...films(37, 'f0', 'Match'),
      ...films(1000, 'f1', 'Other'),
      ...films(402, 'f2', 'Added'),
    ],
  };

  it('reads N titles in M folders, with no filter', () => {
    expect(treeSummary(HOUSEHOLD, NO_FILTER)).toBe('1,439 titles in 7 folders');
  });

  it('reads the matches of the whole under a filter', () => {
    expect(treeSummary(HOUSEHOLD, filter({ search: 'match' }))).toBe(
      '37 of 1,439 titles'
    );
  });

  it('reads one title in one folder in the singular', () => {
    expect(
      treeSummary({ folders: [folder()], titles: films(1, 'f1') }, NO_FILTER)
    ).toBe('1 title in 1 folder');
  });
});
