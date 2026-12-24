import { describe, it, expect } from 'vitest';

import { collageTiles } from './collageTiles';
import { gradientFromId } from '../gradientFromId/gradientFromId';

/**
 * 89, Playlists, Phase 12 (issue #852): the **Poster collage**'s tiles, for the
 * **Playlist card** and the **Continue card**.
 */
describe('collageTiles', () => {
  it('gives each title its poster over its own gradient, in order', () => {
    expect(
      collageTiles([
        { titleId: 'a', posterPath: 'a/poster.jpg', backdropPath: null },
        { titleId: 'b', posterPath: null, backdropPath: 'b/backdrop.jpg' },
      ])
    ).toEqual([
      { posterUrl: '/api/images/a/poster.jpg', ...gradientFromId('a') },
      { posterUrl: null, ...gradientFromId('b') },
    ]);
  });
});
