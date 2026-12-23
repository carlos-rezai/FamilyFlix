import { describe, it, expect, vi } from 'vitest';

import { moveToEpisode, type SidewaysNavigate } from './moveToEpisode';

/**
 * 86, Episode skip, the refactor (issue #812): the player's one **Sideways
 * move** to an **Episode**, which **Up next** and **Episode skip** both make.
 */
describe('moveToEpisode', () => {
  it('replaces the entry with the episode’s play path, once', () => {
    const navigate = vi.fn<SidewaysNavigate>();

    moveToEpisode(navigate, 's1e2');

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/episode/s1e2/play', {
      replace: true,
    });
  });

  it('encodes the id, so it arrives as one path segment', () => {
    const navigate = vi.fn<SidewaysNavigate>();

    moveToEpisode(navigate, 'a/b c');

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      '/episode/a%2Fb%20c/play',
      { replace: true }
    );
  });
});
