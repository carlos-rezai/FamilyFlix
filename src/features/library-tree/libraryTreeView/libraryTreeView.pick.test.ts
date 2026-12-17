import { describe, it, expect } from 'vitest';

import type {
  LibraryTitle,
  LibraryTree,
  LibraryTreeFolder,
  TitlePick,
} from '@/types';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import {
  bulkBarView,
  folderTick,
  NO_FILTER,
  tickFolder,
  type TreeFilter,
} from './libraryTreeView';

/**
 * 85 — Library tree, Phase 6: "Select and the Bulk bar" (issue #799).
 *
 * The **Pick**'s pure parts, over the **Library tree** read and a
 * `TitlePick` (`{ movieIds, seriesIds }`, split by table):
 *
 * - `folderTick(tree, filter, folder, pick)` — a root's tri-state tick over
 *   its titles that match the filter: `true` when every one is picked,
 *   `false` when none is, `'mixed'` between. A title the filter hides, picked
 *   or not, never counts.
 * - `tickFolder(tree, filter, folder, pick)` — the Pick after that tick's
 *   press: every matching title picked, or, when all already were, every
 *   matching title let go. A title outside the filter or the folder keeps
 *   its place in the Pick.
 * - `bulkBarView(tree, pick)` — the **Bulk bar**'s words: _37 titles
 *   picked_, _31 movies · 6 series_, and whether _Clear details_ is disabled
 *   (every picked title has _No details_).
 */

const MOVIES: LibraryTreeFolder = {
  id: 'f1',
  path: 'D:\\Movies',
  reachable: true,
  scanned: true,
};

const SERIES: LibraryTreeFolder = {
  id: 'f2',
  path: 'E:\\Series',
  reachable: true,
  scanned: true,
};

const HEAT = makeLibraryMovie({
  id: 'm1',
  title: 'Heat',
  libraryFolderId: 'f1',
});
const HEATHERS = makeLibraryMovie({
  id: 'm2',
  title: 'Heathers',
  libraryFolderId: 'f1',
});
const COCO = makeLibraryMovie({
  id: 'm3',
  title: 'Coco',
  libraryFolderId: 'f1',
});
const BLUEY = makeLibrarySeries({
  id: 's1',
  title: 'Bluey',
  libraryFolderId: 'f2',
});
const ARCANE = makeLibrarySeries({
  id: 's2',
  title: 'Arcane',
  libraryFolderId: 'f2',
});

const TREE: LibraryTree = {
  folders: [MOVIES, SERIES],
  titles: [ARCANE, BLUEY, COCO, HEAT, HEATHERS],
};

const pick = (...titles: LibraryTitle[]): TitlePick => ({
  movieIds: titles.flatMap((t) => (t.kind === 'movie' ? [t.id] : [])),
  seriesIds: titles.flatMap((t) => (t.kind === 'series' ? [t.id] : [])),
});

const NONE = pick();

const searching = (search: string): TreeFilter => ({ ...NO_FILTER, search });

/** A Pick's ids, order aside. */
const sorted = (held: TitlePick) => ({
  movieIds: [...held.movieIds].sort(),
  seriesIds: [...held.seriesIds].sort(),
});

describe('folderTick — the tri-state over a root’s titles', () => {
  it('reads false with none of its titles picked', () => {
    expect(folderTick(TREE, NO_FILTER, MOVIES, NONE)).toBe(false);
  });

  it('reads true with every one of its titles picked', () => {
    expect(
      folderTick(TREE, NO_FILTER, MOVIES, pick(COCO, HEAT, HEATHERS))
    ).toBe(true);
  });

  it('reads mixed with some of its titles picked', () => {
    expect(folderTick(TREE, NO_FILTER, MOVIES, pick(HEAT))).toBe('mixed');
  });

  it('counts only its own titles: another root’s picks leave it unticked', () => {
    expect(folderTick(TREE, NO_FILTER, MOVIES, pick(BLUEY, ARCANE))).toBe(
      false
    );
  });

  it('reads a show’s root by seriesIds, a film’s id there never counting', () => {
    expect(folderTick(TREE, NO_FILTER, SERIES, pick(BLUEY, ARCANE))).toBe(true);
    expect(
      folderTick(TREE, NO_FILTER, SERIES, {
        movieIds: ['s1', 's2'],
        seriesIds: [],
      })
    ).toBe(false);
  });
});

describe('folderTick — over the titles that match', () => {
  it('reads true when every matching title is picked, the hidden ones not', () => {
    expect(
      folderTick(TREE, searching('heat'), MOVIES, pick(HEAT, HEATHERS))
    ).toBe(true);
  });

  it('reads mixed when some matching title is unpicked', () => {
    expect(folderTick(TREE, searching('heat'), MOVIES, pick(HEAT))).toBe(
      'mixed'
    );
  });

  it('reads false when only a title the filter hides is picked', () => {
    expect(folderTick(TREE, searching('heat'), MOVIES, pick(COCO))).toBe(false);
  });
});

describe('tickFolder — a root’s tick pressed', () => {
  it('picks every one of its titles when none is picked', () => {
    expect(sorted(tickFolder(TREE, NO_FILTER, MOVIES, NONE))).toEqual(
      sorted(pick(COCO, HEAT, HEATHERS))
    );
  });

  it('picks the rest of its titles from mixed', () => {
    expect(sorted(tickFolder(TREE, NO_FILTER, MOVIES, pick(HEAT)))).toEqual(
      sorted(pick(COCO, HEAT, HEATHERS))
    );
  });

  it('lets every one of its titles go when all are picked', () => {
    expect(
      sorted(tickFolder(TREE, NO_FILTER, MOVIES, pick(COCO, HEAT, HEATHERS)))
    ).toEqual(NONE);
  });

  it('keeps another root’s picks as they were', () => {
    expect(sorted(tickFolder(TREE, NO_FILTER, MOVIES, pick(BLUEY)))).toEqual(
      sorted(pick(BLUEY, COCO, HEAT, HEATHERS))
    );
  });

  it('picks a show’s root under seriesIds', () => {
    expect(sorted(tickFolder(TREE, NO_FILTER, SERIES, NONE))).toEqual(
      sorted(pick(ARCANE, BLUEY))
    );
  });
});

describe('tickFolder — only the titles that match', () => {
  it('picks the matching titles alone', () => {
    expect(sorted(tickFolder(TREE, searching('heat'), MOVIES, NONE))).toEqual(
      sorted(pick(HEAT, HEATHERS))
    );
  });

  it('lets only the matching titles go, a hidden pick kept', () => {
    expect(
      sorted(
        tickFolder(TREE, searching('heat'), MOVIES, pick(COCO, HEAT, HEATHERS))
      )
    ).toEqual(sorted(pick(COCO)));
  });

  it('picks the rest of the matching titles from mixed, a hidden pick kept', () => {
    expect(
      sorted(tickFolder(TREE, searching('heat'), MOVIES, pick(COCO, HEAT)))
    ).toEqual(sorted(pick(COCO, HEAT, HEATHERS)));
  });
});

describe('bulkBarView — the count', () => {
  it('reads 2 titles picked', () => {
    expect(bulkBarView(TREE, pick(HEAT, BLUEY)).count).toBe('2 titles picked');
  });

  it('reads 1 title picked in the singular', () => {
    expect(bulkBarView(TREE, pick(HEAT)).count).toBe('1 title picked');
  });

  it('counts only the picked titles the tree still holds', () => {
    expect(
      bulkBarView(TREE, { movieIds: ['m1', 'gone'], seriesIds: [] }).count
    ).toBe('1 title picked');
  });
});

describe('bulkBarView — the kinds', () => {
  it('reads 3 movies · 2 series', () => {
    expect(
      bulkBarView(TREE, pick(COCO, HEAT, HEATHERS, ARCANE, BLUEY)).detail
    ).toBe('3 movies · 2 series');
  });

  it('reads 1 movie · 1 series in the singular', () => {
    expect(bulkBarView(TREE, pick(HEAT, BLUEY)).detail).toBe(
      '1 movie · 1 series'
    );
  });

  it('reads the movies alone with no show picked', () => {
    expect(bulkBarView(TREE, pick(HEAT, COCO)).detail).toBe('2 movies');
  });

  it('reads the series alone with no film picked', () => {
    expect(bulkBarView(TREE, pick(BLUEY)).detail).toBe('1 series');
  });
});

describe('bulkBarView — Clear details', () => {
  const BARE_HEAT = { ...HEAT, details: 'none' as const };
  const BARE_BLUEY = { ...BLUEY, details: 'none' as const };
  const BARE: LibraryTree = {
    folders: [MOVIES, SERIES],
    titles: [ARCANE, BARE_BLUEY, COCO, BARE_HEAT, HEATHERS],
  };

  it('is disabled when every picked title has No details', () => {
    expect(bulkBarView(BARE, pick(BARE_HEAT, BARE_BLUEY)).clearDisabled).toBe(
      true
    );
  });

  it('is enabled when one picked title has details', () => {
    expect(bulkBarView(BARE, pick(BARE_HEAT, COCO)).clearDisabled).toBe(false);
  });
});
