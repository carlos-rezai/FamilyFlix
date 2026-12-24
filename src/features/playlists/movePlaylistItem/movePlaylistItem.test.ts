import { describe, it, expect } from 'vitest';

import { movePlaylistItem } from './movePlaylistItem';
import type { PlaylistItemRef } from '@/types';
import { playlistItemKey } from '@/utils';

const A: PlaylistItemRef = { kind: 'movie', movieId: 'a' };
const B: PlaylistItemRef = { kind: 'movie', movieId: 'b' };
const C: PlaylistItemRef = { kind: 'movie', movieId: 'c' };
/** Two seasons with no episodes left: stored, and never drawn. */
const H1: PlaylistItemRef = { kind: 'season', seriesId: 's', season: 1 };
const H2: PlaylistItemRef = { kind: 'season', seriesId: 's', season: 2 };

const SHOWN = [A, B, C].map(playlistItemKey);

/**
 * 89, Playlists, Phase 8 (issue #847): _Move up_ and _Move down_ over the
 * stored items, a hidden season stepped past.
 */
describe('movePlaylistItem', () => {
  it.each<[string, PlaylistItemRef, 'up' | 'down', PlaylistItemRef[]]>([
    ['up', B, 'up', [B, A, H1, H2, C]],
    ['down', A, 'down', [H1, B, A, H2, C]],
    ['up past a hidden season', C, 'up', [A, H1, C, B, H2]],
    ['down past a hidden season', B, 'down', [A, H1, H2, C, B]],
  ])(
    'moves %s to just past the nearest one drawn, the hidden left in their order',
    (_, item, move, moved) => {
      expect(
        movePlaylistItem([A, H1, B, H2, C], SHOWN, playlistItemKey(item), move)
      ).toEqual(moved);
    }
  );

  it.each<[string, PlaylistItemRef, 'up' | 'down']>([
    ['the first drawn up', A, 'up'],
    ['the last drawn down', C, 'down'],
    ['one that is hidden', H1, 'down'],
  ])('leaves the list alone for %s', (_, item, move) => {
    const items = [H1, A, B, C, H2];

    expect(movePlaylistItem(items, SHOWN, playlistItemKey(item), move)).toEqual(
      items
    );
  });
});
