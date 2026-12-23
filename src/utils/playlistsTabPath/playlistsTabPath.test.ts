import { describe, it, expect } from 'vitest';

import { playlistsTabPath } from './playlistsTabPath';

/**
 * 89, Playlists, Phase 2 (issue #837): the Playlists tab as a route, the
 * **Playlist page**'s **Landing**.
 */
describe('playlistsTabPath', () => {
  it('names the library home on its Playlists tab', () => {
    expect(playlistsTabPath()).toBe('/?tab=playlists');
  });
});
