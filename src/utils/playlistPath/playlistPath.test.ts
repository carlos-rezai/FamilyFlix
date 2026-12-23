import { describe, it, expect } from 'vitest';

import { playlistPath } from './playlistPath';

/** 89, Playlists, Phase 2 (issue #837): the **Playlist page** as a route. */
describe('playlistPath', () => {
  it('names the playlist’s page', () => {
    expect(playlistPath('p1')).toBe('/playlist/p1');
  });

  it('encodes a character that cannot travel in a path as it is', () => {
    expect(playlistPath('a/b c')).toBe('/playlist/a%2Fb%20c');
  });
});
