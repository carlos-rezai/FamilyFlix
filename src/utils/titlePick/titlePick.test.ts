import { describe, it, expect } from 'vitest';

import type { LibraryTree, TitlePick } from '@/types';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import {
  isPicked,
  NO_PICK,
  parseTitlePick,
  pickedTitles,
  pickOf,
  pickSize,
  tickTitle,
} from './titlePick';

/**
 * 85, Library tree, the refactor (issue #804): the **Pick**'s vocabulary, one
 * home for the four features that hold one. A `TitlePick` names its titles by
 * table, `{ movieIds, seriesIds }`:
 *
 * - `NO_PICK`, nothing picked; `pickOf(titles)`, the Pick of some titles;
 *   `pickSize(pick)`, how many it names.
 * - `isPicked(title, pick)` by the title's table; `tickTitle(title, pick)`,
 *   the Pick after its tick, in or out.
 * - `pickedTitles(tree, pick)`, the titles the tree holds that it picks, in
 *   the tree's order.
 * - `parseTitlePick(value)`, a Pick read off an unknown value (a location's
 *   state, a request's body): two lists of non-empty ids, else `null`, and
 *   anything beyond the two lists left behind.
 */

const HEAT = makeLibraryMovie({ id: 'm1', title: 'Heat' });
const COCO = makeLibraryMovie({ id: 'm2', title: 'Coco' });
const BLUEY = makeLibrarySeries({ id: 's1', title: 'Bluey' });
// A show whose id a film's shares: a Pick tells them apart by table.
const TWIN = makeLibrarySeries({ id: 'm1', title: 'Twin' });

const TREE: LibraryTree = { folders: [], titles: [BLUEY, COCO, HEAT] };

describe('NO_PICK', () => {
  it('names no title', () => {
    expect(NO_PICK).toEqual({ movieIds: [], seriesIds: [] });
  });
});

describe('pickOf', () => {
  it('splits the titles by table, in their order', () => {
    expect(pickOf([HEAT, BLUEY, COCO])).toEqual({
      movieIds: ['m1', 'm2'],
      seriesIds: ['s1'],
    });
  });

  it('makes nothing picked of no titles', () => {
    expect(pickOf([])).toEqual(NO_PICK);
  });
});

describe('pickSize', () => {
  it('counts the movies and the series a Pick names', () => {
    expect(pickSize({ movieIds: ['m1', 'm2'], seriesIds: ['s1'] })).toBe(3);
  });

  it('reads 0 for nothing picked', () => {
    expect(pickSize(NO_PICK)).toBe(0);
  });
});

describe('isPicked', () => {
  const pick: TitlePick = { movieIds: ['m1'], seriesIds: ['s1'] };

  it('holds a picked film and a picked show', () => {
    expect(isPicked(HEAT, pick)).toBe(true);
    expect(isPicked(BLUEY, pick)).toBe(true);
  });

  it('does not hold a title left out', () => {
    expect(isPicked(COCO, pick)).toBe(false);
  });

  it('reads a title by its own table, a film’s id never picking a show', () => {
    expect(isPicked(TWIN, pick)).toBe(false);
  });
});

describe('tickTitle', () => {
  it('puts an unpicked title in, after the rest', () => {
    expect(tickTitle(COCO, { movieIds: ['m1'], seriesIds: [] })).toEqual({
      movieIds: ['m1', 'm2'],
      seriesIds: [],
    });
  });

  it('takes a picked title out, the rest kept', () => {
    expect(
      tickTitle(HEAT, { movieIds: ['m1', 'm2'], seriesIds: ['s1'] })
    ).toEqual({ movieIds: ['m2'], seriesIds: ['s1'] });
  });

  it('ticks a show under seriesIds', () => {
    expect(tickTitle(BLUEY, NO_PICK)).toEqual({
      movieIds: [],
      seriesIds: ['s1'],
    });
  });
});

describe('pickedTitles', () => {
  it('answers the picked titles in the tree’s order, not the Pick’s', () => {
    const pick: TitlePick = { movieIds: ['m1', 'm2'], seriesIds: ['s1'] };

    expect(pickedTitles(TREE, pick).map((title) => title.title)).toEqual([
      'Bluey',
      'Coco',
      'Heat',
    ]);
  });

  it('leaves out an id the tree no longer holds', () => {
    const pick: TitlePick = { movieIds: ['m1', 'gone'], seriesIds: [] };

    expect(pickedTitles(TREE, pick)).toEqual([HEAT]);
  });
});

describe('parseTitlePick', () => {
  it('reads a Pick of two lists of ids', () => {
    expect(parseTitlePick({ movieIds: ['m1'], seriesIds: ['s1'] })).toEqual({
      movieIds: ['m1'],
      seriesIds: ['s1'],
    });
  });

  it('reads two empty lists as nothing picked', () => {
    expect(parseTitlePick({ movieIds: [], seriesIds: [] })).toEqual(NO_PICK);
  });

  it('leaves behind anything beyond the two lists', () => {
    expect(
      parseTitlePick({ movieIds: ['m1'], seriesIds: [], scope: 'picked' })
    ).toEqual({ movieIds: ['m1'], seriesIds: [] });
  });

  it('reads no Pick off a value that is not an object', () => {
    expect(parseTitlePick(null)).toBeNull();
    expect(parseTitlePick(undefined)).toBeNull();
    expect(parseTitlePick('m1')).toBeNull();
    expect(parseTitlePick(['m1'])).toBeNull();
  });

  it('reads no Pick with a list missing or not a list', () => {
    expect(parseTitlePick({ movieIds: ['m1'] })).toBeNull();
    expect(parseTitlePick({ seriesIds: ['s1'] })).toBeNull();
    expect(parseTitlePick({ movieIds: 'm1', seriesIds: [] })).toBeNull();
  });

  it('reads no Pick with an id that is not a string, or empty', () => {
    expect(parseTitlePick({ movieIds: [1], seriesIds: [] })).toBeNull();
    expect(parseTitlePick({ movieIds: [], seriesIds: [''] })).toBeNull();
  });
});
