import { describe, it, expect } from 'vitest';

import {
  episodeEntry,
  movieEntry,
} from '@/test-support/makeQueueEntry/makeQueueEntry';
import { playlistPlayPath } from './playlistPlayPath';

/**
 * 89, Playlists, Phase 5 (issue #842): the player on one entry of a
 * **Playlist queue**: the title's own play route, the playlist and its item in
 * the query.
 */
describe('playlistPlayPath', () => {
  /** A path in its parts, the query read as the player reads it. */
  function read(path: string) {
    const [pathname, query] = path.split('?');
    return { pathname, query: Object.fromEntries(new URLSearchParams(query)) };
  }

  it('is a movie’s play route, with the playlist and its item', () => {
    expect(read(playlistPlayPath('p1', movieEntry('heat', 'Heat')))).toEqual({
      pathname: '/movie/heat/play',
      query: { playlist: 'p1', item: 'movie:heat' },
    });
  });

  it('is an episode’s play route, with the item that holds it', () => {
    expect(
      read(playlistPlayPath('p1', episodeEntry('season:harbor:1', 1, 2)))
    ).toEqual({
      pathname: '/episode/s1e2/play',
      query: { playlist: 'p1', item: 'season:harbor:1' },
    });
  });

  it('encodes every id, so each arrives whole', () => {
    expect(
      read(playlistPlayPath('p&1 #', movieEntry('a/b c', 'A title')))
    ).toEqual({
      pathname: '/movie/a%2Fb%20c/play',
      query: { playlist: 'p&1 #', item: 'movie:a/b c' },
    });
  });
});
