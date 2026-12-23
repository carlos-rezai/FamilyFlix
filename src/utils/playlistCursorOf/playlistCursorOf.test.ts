import { describe, it, expect } from 'vitest';

import {
  episodeEntry,
  movieEntry,
} from '@/test-support/makeQueueEntry/makeQueueEntry';
import { playlistCursorOf } from './playlistCursorOf';

/**
 * 89, Playlists, Phase 6 (issue #844): the **Playlist cursor** on an entry
 * names its item, and its episode when it is one.
 */
describe('playlistCursorOf', () => {
  it('names a movie by its item alone', () => {
    expect(playlistCursorOf(movieEntry('heat', 'Heat'))).toEqual({
      itemKey: 'movie:heat',
      episodeId: null,
    });
  });

  it('names an episode beside the item that holds it', () => {
    expect(playlistCursorOf(episodeEntry('season:harbor:1', 1, 2))).toEqual({
      itemKey: 'season:harbor:1',
      episodeId: 's1e2',
    });
  });
});
