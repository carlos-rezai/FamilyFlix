import { describe, it, expect } from 'vitest';

import type { PlaylistItemRef } from '@/types';
import { playlistItemKey } from './playlistItemKey';

/** 89, Playlists, Phase 2 (issue #837): how a **Playlist item** is named. */
describe('playlistItemKey', () => {
  it.each<[PlaylistItemRef, string]>([
    [{ kind: 'movie', movieId: 'heat' }, 'movie:heat'],
    [{ kind: 'series', seriesId: 'harbor' }, 'series:harbor'],
    [{ kind: 'season', seriesId: 'harbor', season: 0 }, 'season:harbor:0'],
  ])('names %o', (item, key) => {
    expect(playlistItemKey(item)).toBe(key);
  });
});
