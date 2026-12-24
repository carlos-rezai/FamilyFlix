import { describe, it, expect } from 'vitest';

import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import { collageTiles } from '@/utils';
import { playlistCard } from './playlistCard';

/**
 * 89, Playlists, the refactor (issue #860): a playlist as the tab's read lists
 * it, on its **Playlist card**.
 */
describe('playlistCard', () => {
  it('draws its name, its meta line, its Loop and its collage', () => {
    const collage = [
      { titleId: 'heat', posterPath: 'heat/poster.jpg', backdropPath: null },
      { titleId: 'ronin', posterPath: null, backdropPath: null },
    ];

    expect(
      playlistCard({
        playlist: makePlaylist({ name: 'Friday', loop: true }),
        titleCount: 2,
        runtimeMinutes: 292,
        collage,
      })
    ).toEqual({
      name: 'Friday',
      meta: '2 titles · 4h 52m',
      loop: true,
      collage: collageTiles(collage),
    });
  });

  it('draws an empty one as Empty, with no collage', () => {
    const card = playlistCard({
      playlist: makePlaylist(),
      titleCount: 0,
      runtimeMinutes: null,
      collage: [],
    });

    expect(card).toMatchObject({ meta: 'Empty', loop: false, collage: [] });
  });
});
