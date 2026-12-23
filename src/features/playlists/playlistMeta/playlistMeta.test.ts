import { describe, it, expect } from 'vitest';

import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import { playlistMeta } from './playlistMeta';

/**
 * 89, Playlists, Phase 2 (issue #837): a playlist's meta line. Issue #840: its
 * length after the count, left off while no runtime is known.
 */
describe('playlistMeta', () => {
  it.each([
    [0, null, 'Empty'],
    [1, null, '1 title'],
    [3, null, '3 titles'],
    [3, 310, '3 titles · 5h 10m'],
    [1, 42, '1 title · 42m'],
  ])('says %i titles of %s minutes as %s', (titleCount, minutes, words) => {
    expect(
      playlistMeta({
        playlist: makePlaylist(),
        titleCount,
        runtimeMinutes: minutes,
        collage: [],
      })
    ).toBe(words);
  });
});
