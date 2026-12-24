import { describe, it, expect } from 'vitest';

import {
  episodeEntry,
  movieEntry,
} from '@/test-support/makeQueueEntry/makeQueueEntry';
import { queueIndexOf } from './queueIndexOf';

/**
 * 89, Playlists, the refactor (issue #860): which entry of the **Playlist
 * queue** the **Playlist cursor** is on, one rule for the **Playlist page** and
 * the **Continue card**.
 */
describe('queueIndexOf', () => {
  const queue = [
    movieEntry('heat', 'Heat'),
    episodeEntry('series:harbor', 1, 1),
    episodeEntry('series:harbor', 1, 2),
    episodeEntry('season:harbor:1', 1, 1),
    episodeEntry('season:harbor:1', 1, 2),
  ];

  it('finds a movie by its item', () => {
    const cursor = { itemKey: 'movie:heat', episodeId: null };

    expect(queueIndexOf(queue, cursor)).toBe(0);
  });

  it('tells apart an episode its series and its season both hold', () => {
    const on = (itemKey: string) =>
      queueIndexOf(queue, { itemKey, episodeId: 's1e2' });

    expect(on('series:harbor')).toBe(2);
    expect(on('season:harbor:1')).toBe(4);
  });

  it('is -1 for a playlist never played', () => {
    expect(queueIndexOf(queue, null)).toBe(-1);
  });

  it('is -1 once the item has left the playlist', () => {
    const cursor = { itemKey: 'movie:gone', episodeId: null };

    expect(queueIndexOf(queue, cursor)).toBe(-1);
  });

  it('is -1 once the episode is no longer there', () => {
    const cursor = { itemKey: 'series:harbor', episodeId: 's1e9' };

    expect(queueIndexOf(queue, cursor)).toBe(-1);
  });
});
