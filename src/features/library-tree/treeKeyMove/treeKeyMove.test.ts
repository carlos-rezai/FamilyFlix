import { describe, it, expect } from 'vitest';

import type { LibraryTree } from '@/types';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import { treeRows, type TreeRowView } from '../libraryTreeView/libraryTreeView';
import { treeKeyMove } from './treeKeyMove';

/**
 * 85, Library tree, Phase 3 (issue #796): `treeKeyMove(rows, from, key)`, pure:
 * the rows drawn, the key of the row holding the roving focus and the key
 * pressed → what the press does. ↓ / ↑ move among the visible rows; → opens a
 * closed row, or on an open one goes to its first child; ← closes an open row,
 * or goes to the row's parent; Home / End go to the first and the last visible
 * row. Note rows never take the focus. `{ focus: key }` moves the focus, `{
 * toggle: key }` opens or closes that row, `null` does nothing: at an edge, on
 * a row with nothing to open, or from a row that takes no focus.
 *
 * Since phase 4 (issue #797) a Title folder opens onto its files: → on a
 * closed one opens it (`libraryTreeView.files.test.ts` walks its files).
 */

const MOVIES = 'D:\\Movies';
const EMPTY = 'D:\\Empty';
const SERIES = 'E:\\Series';
const MEDIA = 'C:\\FamilyFlix\\media';

/** 27 films under Movies: 25 drawn, then _Show 2 more_. */
const FILMS = Array.from({ length: 27 }, (_, index) => {
  const n = String(index + 1).padStart(2, '0');
  return makeLibraryMovie({
    id: `m${n}`,
    title: `Film ${n}`,
    libraryFolderId: 'f1',
  });
});

const LIBRARY: LibraryTree = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f3', path: EMPTY, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
    { id: null, path: MEDIA, reachable: true, scanned: true },
  ],
  titles: [
    ...FILMS,
    makeLibrarySeries({ id: 's1', title: 'Bluey', libraryFolderId: 'f2' }),
    makeLibraryMovie({ id: 'c1', title: 'Coco', libraryFolderId: null }),
  ],
};

/**
 * Movies, Empty and Series open, _Added in FamilyFlix_ closed:
 *
 *   f:f1 · t:movie:m01 … t:movie:m25 · m:f:f1 ·
 *   f:f3 · n:f:f3 ·
 *   f:f2 · t:series:s1 ·
 *   f:added
 */
const ROWS: TreeRowView[] = treeRows(LIBRARY, {
  open: new Set(['f:f1', 'f:f3', 'f:f2']),
  shown: {},
});

const FIRST_FILM = 't:movie:m01';
const LAST_FILM = 't:movie:m25';
const MORE = 'm:f:f1';
const NOTE = 'n:f:f3';
const BLUEY = 't:series:s1';

describe('the fixture', () => {
  it('draws the rows the moves are read against', () => {
    expect(ROWS.map((row) => row.key)).toEqual([
      'f:f1',
      ...FILMS.slice(0, 25).map((film) => `t:movie:${film.id}`),
      MORE,
      'f:f3',
      NOTE,
      'f:f2',
      BLUEY,
      'f:added',
    ]);
  });
});

describe('treeKeyMove — ArrowDown', () => {
  it('goes from an open folder row to its first Title folder', () => {
    expect(treeKeyMove(ROWS, 'f:f1', 'ArrowDown')).toEqual({
      focus: FIRST_FILM,
    });
  });

  it('goes from a Title folder row to the next one', () => {
    expect(treeKeyMove(ROWS, FIRST_FILM, 'ArrowDown')).toEqual({
      focus: 't:movie:m02',
    });
  });

  it('goes from the last drawn Title folder to Show more', () => {
    expect(treeKeyMove(ROWS, LAST_FILM, 'ArrowDown')).toEqual({
      focus: MORE,
    });
  });

  it('goes from Show more to the next root', () => {
    expect(treeKeyMove(ROWS, MORE, 'ArrowDown')).toEqual({ focus: 'f:f3' });
  });

  it('skips a note row', () => {
    expect(treeKeyMove(ROWS, 'f:f3', 'ArrowDown')).toEqual({ focus: 'f:f2' });
  });

  it('goes from a series’ row to the closed root below', () => {
    expect(treeKeyMove(ROWS, BLUEY, 'ArrowDown')).toEqual({
      focus: 'f:added',
    });
  });

  it('does nothing on the last visible row', () => {
    expect(treeKeyMove(ROWS, 'f:added', 'ArrowDown')).toBeNull();
  });
});

describe('treeKeyMove — ArrowUp', () => {
  it('goes from a closed folder row to the row above', () => {
    expect(treeKeyMove(ROWS, 'f:added', 'ArrowUp')).toEqual({ focus: BLUEY });
  });

  it('goes from the first Title folder to its root', () => {
    expect(treeKeyMove(ROWS, FIRST_FILM, 'ArrowUp')).toEqual({
      focus: 'f:f1',
    });
  });

  it('goes from Show more to the last drawn Title folder', () => {
    expect(treeKeyMove(ROWS, MORE, 'ArrowUp')).toEqual({ focus: LAST_FILM });
  });

  it('goes from a root to the Show more above it', () => {
    expect(treeKeyMove(ROWS, 'f:f3', 'ArrowUp')).toEqual({ focus: MORE });
  });

  it('skips a note row', () => {
    expect(treeKeyMove(ROWS, 'f:f2', 'ArrowUp')).toEqual({ focus: 'f:f3' });
  });

  it('does nothing on the first row', () => {
    expect(treeKeyMove(ROWS, 'f:f1', 'ArrowUp')).toBeNull();
  });
});

describe('treeKeyMove — Home and End', () => {
  it('goes to the first row from a Title folder', () => {
    expect(treeKeyMove(ROWS, BLUEY, 'Home')).toEqual({ focus: 'f:f1' });
  });

  it('goes to the first row from Show more', () => {
    expect(treeKeyMove(ROWS, MORE, 'Home')).toEqual({ focus: 'f:f1' });
  });

  it('goes to the last visible row from a folder row', () => {
    expect(treeKeyMove(ROWS, 'f:f1', 'End')).toEqual({ focus: 'f:added' });
  });

  it('goes to the last visible row from a Title folder', () => {
    expect(treeKeyMove(ROWS, FIRST_FILM, 'End')).toEqual({
      focus: 'f:added',
    });
  });

  it('does nothing with Home on the first row', () => {
    expect(treeKeyMove(ROWS, 'f:f1', 'Home')).toBeNull();
  });

  it('does nothing with End on the last row', () => {
    expect(treeKeyMove(ROWS, 'f:added', 'End')).toBeNull();
  });
});

describe('treeKeyMove — ArrowRight', () => {
  it('opens a closed folder row', () => {
    expect(treeKeyMove(ROWS, 'f:added', 'ArrowRight')).toEqual({
      toggle: 'f:added',
    });
  });

  it('goes from an open folder row to its first child', () => {
    expect(treeKeyMove(ROWS, 'f:f1', 'ArrowRight')).toEqual({
      focus: FIRST_FILM,
    });
  });

  it('goes from an open series root to its one Title folder', () => {
    expect(treeKeyMove(ROWS, 'f:f2', 'ArrowRight')).toEqual({ focus: BLUEY });
  });

  it('does nothing on an open folder whose only child is a note', () => {
    expect(treeKeyMove(ROWS, 'f:f3', 'ArrowRight')).toBeNull();
  });

  it('opens a closed Title folder', () => {
    expect(treeKeyMove(ROWS, FIRST_FILM, 'ArrowRight')).toEqual({
      toggle: FIRST_FILM,
    });
  });

  it('does nothing on Show more', () => {
    expect(treeKeyMove(ROWS, MORE, 'ArrowRight')).toBeNull();
  });
});

describe('treeKeyMove — ArrowLeft', () => {
  it('closes an open folder row', () => {
    expect(treeKeyMove(ROWS, 'f:f1', 'ArrowLeft')).toEqual({
      toggle: 'f:f1',
    });
  });

  it('does nothing on a closed folder row, which has no parent', () => {
    expect(treeKeyMove(ROWS, 'f:added', 'ArrowLeft')).toBeNull();
  });

  it('goes from a Title folder to its root', () => {
    expect(treeKeyMove(ROWS, 't:movie:m12', 'ArrowLeft')).toEqual({
      focus: 'f:f1',
    });
  });

  it('goes from the last drawn Title folder to its root', () => {
    expect(treeKeyMove(ROWS, LAST_FILM, 'ArrowLeft')).toEqual({
      focus: 'f:f1',
    });
  });

  it('goes from a series’ row to its own root, not the one above', () => {
    expect(treeKeyMove(ROWS, BLUEY, 'ArrowLeft')).toEqual({ focus: 'f:f2' });
  });

  it('goes from Show more to the root it pages', () => {
    expect(treeKeyMove(ROWS, MORE, 'ArrowLeft')).toEqual({ focus: 'f:f1' });
  });
});

describe('treeKeyMove — rows that take no focus', () => {
  it('does nothing from a note row', () => {
    expect(treeKeyMove(ROWS, NOTE, 'ArrowDown')).toBeNull();
  });

  it('does nothing from a key no row has', () => {
    expect(treeKeyMove(ROWS, 'f:gone', 'ArrowDown')).toBeNull();
  });
});

describe('treeKeyMove — under a filter', () => {
  it('reads a root drawn open under the filter as open', () => {
    const filtered = treeRows(
      LIBRARY,
      { open: new Set(), shown: {} },
      {
        search: 'bluey',
        kind: 'all',
        genre: null,
        noDetails: false,
        unreachable: false,
      }
    );

    expect(treeKeyMove(filtered, 'f:f2', 'ArrowRight')).toEqual({
      focus: BLUEY,
    });
    expect(treeKeyMove(filtered, 'f:f2', 'ArrowLeft')).toEqual({
      toggle: 'f:f2',
    });
  });
});
