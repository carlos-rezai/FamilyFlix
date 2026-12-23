import { describe, it, expect } from 'vitest';

import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import { playlistMeta } from './playlistMeta';

/** 89, Playlists, Phase 2 (issue #837): a playlist's meta line. */
describe('playlistMeta', () => {
  it.each([
    [0, 'Empty'],
    [1, '1 title'],
    [3, '3 titles'],
  ])('says %i as %s', (titleCount, words) => {
    expect(playlistMeta({ playlist: makePlaylist(), titleCount })).toBe(words);
  });
});
