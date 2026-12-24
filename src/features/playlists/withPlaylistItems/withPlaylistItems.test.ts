import { describe, it, expect } from 'vitest';

import { withPlaylistItems } from './withPlaylistItems';
import {
  makePlaylist,
  playlistDetailJson,
} from '@/test-support/makePlaylist/makePlaylist';
import { movieEntry } from '@/test-support/makeQueueEntry/makeQueueEntry';
import type { PlaylistDetail, PlaylistItemRef } from '@/types';

const HEAT: PlaylistItemRef = { kind: 'movie', movieId: 'm1' };
const RONIN: PlaylistItemRef = { kind: 'movie', movieId: 'm2' };
/** A season with no episodes left: stored, with no row. */
const HIDDEN: PlaylistItemRef = { kind: 'season', seriesId: 's', season: 9 };

/** _Heat_, 170 minutes, then _Ronin_, 122; on _Heat_. */
const DETAIL: PlaylistDetail = {
  ...playlistDetailJson(
    makePlaylist({
      items: [HEAT, RONIN],
      cursor: { itemKey: 'movie:m1', episodeId: null },
    }),
    ['Heat', 'Ronin'],
    [{ runtimeMinutes: 170 }, { runtimeMinutes: 122 }]
  ),
  runtimeMinutes: 292,
  queue: [movieEntry('m1', 'Heat'), movieEntry('m2', 'Ronin')],
};

/**
 * 89, Playlists, Phase 8 (issue #847): a playlist's detail redrawn over a new
 * list of items, before the server answers.
 */
describe('withPlaylistItems', () => {
  it('puts the rows and the queue in the new order, the place kept', () => {
    const after = withPlaylistItems(DETAIL, [RONIN, HIDDEN, HEAT]);

    expect(after.playlist.items).toEqual([RONIN, HIDDEN, HEAT]);
    expect(after.items.map(({ title }) => title)).toEqual(['Ronin', 'Heat']);
    expect(after.queue.map(({ title }) => title)).toEqual(['Ronin', 'Heat']);
    expect(after.playlist.cursor).toEqual(DETAIL.playlist.cursor);
    expect(after.runtimeMinutes).toBe(292);
  });

  it('counts and times what is left, the place gone with its title', () => {
    const after = withPlaylistItems(DETAIL, [RONIN]);

    expect(after.titleCount).toBe(1);
    expect(after.runtimeMinutes).toBe(122);
    expect(after.playlist.cursor).toBeNull();
  });

  it('knows no length once it holds nothing', () => {
    expect(withPlaylistItems(DETAIL, []).runtimeMinutes).toBeNull();
  });
});
