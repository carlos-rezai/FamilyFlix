import { describe, it, expect } from 'vitest';

import type { PlaylistItemRef } from '@/types';
import { afterPress, holdsItem } from './afterPress';

const HEAT: PlaylistItemRef = { kind: 'movie', movieId: 'heat' };
const HARBOR: PlaylistItemRef = { kind: 'series', seriesId: 'harbor' };
const SEASON: PlaylistItemRef = {
  kind: 'season',
  seriesId: 'harbor',
  season: 2,
};

/**
 * 89, Playlists, Phase 10 (issue #850): a playlist's items after an _Add_
 * toggle's or a menu row's press, and whether they hold the title.
 */
describe('afterPress', () => {
  it('adds at the end, and never twice', () => {
    expect(afterPress([SEASON], HARBOR, true)).toEqual([SEASON, HARBOR]);
    expect(afterPress([HEAT, SEASON], { ...HEAT }, true)).toEqual([
      HEAT,
      SEASON,
    ]);
  });

  it('takes out the one title, and nothing when it is not there', () => {
    expect(afterPress([HEAT, SEASON, HARBOR], HARBOR, false)).toEqual([
      HEAT,
      SEASON,
    ]);
    expect(afterPress([SEASON], HARBOR, false)).toEqual([SEASON]);
  });
});

describe('holdsItem', () => {
  it('tells a series from one of its seasons', () => {
    expect(holdsItem([SEASON], HARBOR)).toBe(false);
    expect(holdsItem([SEASON], { ...SEASON })).toBe(true);
  });
});
