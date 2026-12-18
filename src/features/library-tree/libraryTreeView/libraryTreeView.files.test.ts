import { describe, it, expect } from 'vitest';

import type { LibraryTree, TitleFiles } from '@/types';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import { treeKeyMove } from '../treeKeyMove/treeKeyMove';
import { treeRows, type TreeRowView, type TreeView } from './libraryTreeView';

/**
 * 85, Library tree, Phase 4 (issue #797): a Title folder opens onto what
 * FamilyFlix holds for it, the **Title files** read once on its first open and
 * handed to `treeRows` in `view.files`, by the Title folder row's key. An open
 * movie draws its file rows at level 3; an open series draws its poster's row,
 * then a Season folder row at level 3 for each season (keyed `s:<series
 * id>:<number>`, named by its folder, _N episodes_), which opens onto its
 * episodes' file rows at level 4. A Title folder open before its files land
 * draws nothing under it yet.
 *
 * `treeKeyMove` reads Title and Season folders as rows that open: → opens
 * a closed one or goes to its first child, ← closes an open one. A file row
 * is a leaf.
 */

const MOVIES = 'D:\\Movies';
const SERIES = 'E:\\Series';

const HEAT = makeLibraryMovie({
  id: 'm1',
  title: 'Heat',
  libraryFolderId: 'f1',
});
const COCO = makeLibraryMovie({
  id: 'm2',
  title: 'Coco',
  libraryFolderId: 'f1',
});
const BLUEY = makeLibrarySeries({
  id: 's1',
  title: 'Bluey',
  libraryFolderId: 'f2',
});

const LIBRARY: LibraryTree = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: SERIES, reachable: true, scanned: true },
  ],
  titles: [COCO, HEAT, BLUEY],
};

const HEAT_KEY = 't:movie:m1';
const COCO_KEY = 't:movie:m2';
const BLUEY_KEY = 't:series:s1';
const SEASON_1 = 's:s1:1';
const SEASON_2 = 's:s1:2';

const HEAT_FILES: TitleFiles = {
  files: [
    { name: 'Heat.1995.mkv', kind: 'video' },
    { name: 'poster.jpg', kind: 'image' },
  ],
  seasons: [],
};

const BLUEY_FILES: TitleFiles = {
  files: [{ name: 'poster.jpg', kind: 'image' }],
  seasons: [
    {
      number: 1,
      folder: 'Season 01',
      files: [
        { name: 'Bluey - S01E01.mp4', kind: 'video' },
        { name: 'Bluey - S01E02.mp4', kind: 'video' },
      ],
    },
    {
      number: 2,
      folder: 'S2',
      files: [{ name: 'Bluey - S02E01.mp4', kind: 'video' }],
    },
  ],
};

const FILES = { [HEAT_KEY]: HEAT_FILES, [BLUEY_KEY]: BLUEY_FILES };

/** The rows drawn with these rows open and every read landed. */
const rowsOpen = (open: string[], files: TreeView['files'] = FILES) =>
  treeRows(LIBRARY, { open: new Set(open), shown: {}, files });

/** A row's shape as the tree draws it: its kind, level and words. */
function drawn(row: TreeRowView) {
  switch (row.kind) {
    case 'file':
      return [row.kind, row.level, row.file.name, row.file.kind];
    case 'season':
      return [row.kind, row.level, row.name, row.meta, row.open];
    case 'title':
      return [row.kind, row.level, row.title.title, row.open];
    default:
      return [row.kind, row.level];
  }
}

describe('treeRows — a Title folder opens onto its files', () => {
  it('draws an open movie open, its video then its poster at level 3', () => {
    const rows = rowsOpen(['f:f1', HEAT_KEY]);

    expect(rows.map(drawn)).toEqual([
      ['folder', 1],
      ['title', 2, 'Coco', false],
      ['title', 2, 'Heat', true],
      ['file', 3, 'Heat.1995.mkv', 'video'],
      ['file', 3, 'poster.jpg', 'image'],
      ['folder', 1],
    ]);
  });

  it('draws nothing under an open Title folder whose files have not landed', () => {
    const rows = rowsOpen(['f:f1', COCO_KEY]);

    expect(rows.map(drawn)).toEqual([
      ['folder', 1],
      ['title', 2, 'Coco', true],
      ['title', 2, 'Heat', false],
      ['folder', 1],
    ]);
  });
});

describe('treeRows — a series opens onto its Season folders', () => {
  it('draws its poster, then each Season folder closed by its folder name with its episode count', () => {
    const rows = rowsOpen(['f:f2', BLUEY_KEY]);

    expect(rows.map(drawn)).toEqual([
      ['folder', 1],
      ['folder', 1],
      ['title', 2, 'Bluey', true],
      ['file', 3, 'poster.jpg', 'image'],
      ['season', 3, 'Season 01', '2 episodes', false],
      ['season', 3, 'S2', '1 episode', false],
    ]);
    expect(
      rows.filter((row) => row.kind === 'season').map((row) => row.key)
    ).toEqual([SEASON_1, SEASON_2]);
  });

  it('gives every row a key of its own, files and seasons too', () => {
    const rows = rowsOpen(['f:f1', 'f:f2', HEAT_KEY, BLUEY_KEY, SEASON_1]);
    const keys = rows.map((row) => row.key);

    expect(rows).toHaveLength(12);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('draws an open Season folder’s episodes at level 4', () => {
    const rows = rowsOpen(['f:f2', BLUEY_KEY, SEASON_1]);

    expect(rows.map(drawn).slice(2)).toEqual([
      ['title', 2, 'Bluey', true],
      ['file', 3, 'poster.jpg', 'image'],
      ['season', 3, 'Season 01', '2 episodes', true],
      ['file', 4, 'Bluey - S01E01.mp4', 'video'],
      ['file', 4, 'Bluey - S01E02.mp4', 'video'],
      ['season', 3, 'S2', '1 episode', false],
    ]);
  });

  it('draws no Season folder of a closed series, its open seasons kept for when it opens', () => {
    const closed = rowsOpen(['f:f2', SEASON_1]);
    const reopened = rowsOpen(['f:f2', BLUEY_KEY, SEASON_1]);

    expect(closed.map(drawn)).toEqual([
      ['folder', 1],
      ['folder', 1],
      ['title', 2, 'Bluey', false],
    ]);
    expect(reopened.map(drawn)).toContainEqual([
      'file',
      4,
      'Bluey - S01E02.mp4',
      'video',
    ]);
  });
});

describe('treeKeyMove — Title and Season folders open', () => {
  it('opens a closed Title folder on →, and does nothing on an open one whose files have not landed', () => {
    const closed = rowsOpen(['f:f1']);
    const waiting = rowsOpen(['f:f1', COCO_KEY]);

    expect(treeKeyMove(closed, HEAT_KEY, 'ArrowRight')).toEqual({
      toggle: HEAT_KEY,
    });
    expect(treeKeyMove(waiting, COCO_KEY, 'ArrowRight')).toBeNull();
  });

  it('goes from an open Title folder to its first file on →', () => {
    const rows = rowsOpen(['f:f1', HEAT_KEY]);
    const video = rows.find(
      (row) => row.kind === 'file' && row.file.name === 'Heat.1995.mkv'
    );

    expect(treeKeyMove(rows, HEAT_KEY, 'ArrowRight')).toEqual({
      focus: video?.key,
    });
  });

  it('closes an open Title folder on ←', () => {
    const rows = rowsOpen(['f:f1', HEAT_KEY]);

    expect(treeKeyMove(rows, HEAT_KEY, 'ArrowLeft')).toEqual({
      toggle: HEAT_KEY,
    });
  });

  it('opens a closed Season folder on →, and closes it on ←', () => {
    const closed = rowsOpen(['f:f2', BLUEY_KEY]);
    const open = rowsOpen(['f:f2', BLUEY_KEY, SEASON_1]);

    expect(treeKeyMove(closed, SEASON_1, 'ArrowRight')).toEqual({
      toggle: SEASON_1,
    });
    expect(treeKeyMove(open, SEASON_1, 'ArrowLeft')).toEqual({
      toggle: SEASON_1,
    });
  });

  it('goes from an open Season folder to its first episode on →', () => {
    const rows = rowsOpen(['f:f2', BLUEY_KEY, SEASON_1]);
    const first = rows.find(
      (row) => row.kind === 'file' && row.file.name === 'Bluey - S01E01.mp4'
    );

    expect(treeKeyMove(rows, SEASON_1, 'ArrowRight')).toEqual({
      focus: first?.key,
    });
  });

  it('does nothing on → on a file, and goes to its folder on ←', () => {
    const rows = rowsOpen(['f:f2', BLUEY_KEY, SEASON_1]);
    const episode = rows.find(
      (row) => row.kind === 'file' && row.file.name === 'Bluey - S01E02.mp4'
    );
    const poster = rows.find(
      (row) => row.kind === 'file' && row.file.name === 'poster.jpg'
    );

    expect(treeKeyMove(rows, episode?.key ?? '', 'ArrowRight')).toBeNull();
    expect(treeKeyMove(rows, episode?.key ?? '', 'ArrowLeft')).toEqual({
      focus: SEASON_1,
    });
    expect(treeKeyMove(rows, poster?.key ?? '', 'ArrowLeft')).toEqual({
      focus: BLUEY_KEY,
    });
  });

  it('moves ↓ from a Title folder through its files to the next row', () => {
    const rows = rowsOpen(['f:f1', COCO_KEY, HEAT_KEY]);
    const keys = rows.map((row) => row.key);
    const heat = keys.indexOf(HEAT_KEY);

    expect(treeKeyMove(rows, HEAT_KEY, 'ArrowDown')).toEqual({
      focus: keys[heat + 1],
    });
    expect(treeKeyMove(rows, keys[heat + 2], 'ArrowDown')).toEqual({
      focus: 'f:f2',
    });
  });
});
