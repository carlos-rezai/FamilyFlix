import { describe, it, expect } from 'vitest';

import {
  makePlaylist,
  playlistDetailJson,
} from '@/test-support/makePlaylist/makePlaylist';
import {
  episodeEntry,
  movieEntry,
} from '@/test-support/makeQueueEntry/makeQueueEntry';
import type { PlaylistCursor, PlaylistDetail, QueueEntry } from '@/types';
import { playlistCurrent } from './playlistCurrent';

/**
 * 89, Playlists, the refactor (issue #860): the entry a playlist is on, and
 * the words for it on the **Playlist page**.
 */

const HEAT = movieEntry('heat', 'Heat');
const S01E04 = episodeEntry('season:harbor:1', 1, 4);
const ON_HEAT: PlaylistCursor = { itemKey: 'movie:heat', episodeId: null };
const ON_S01E04: PlaylistCursor = {
  itemKey: 'season:harbor:1',
  episodeId: 's1e4',
};

const detail = (
  cursor: PlaylistCursor | null,
  queue: QueueEntry[]
): PlaylistDetail => ({
  ...playlistDetailJson(makePlaylist({ cursor }), []),
  queue,
});

/** The entry, left part-way. */
const part = (entry: QueueEntry): QueueEntry => ({
  ...entry,
  resumePositionSeconds: 600,
});

describe('playlistCurrent', () => {
  it('has nothing to play while the queue is empty', () => {
    expect(playlistCurrent(detail(null, []))).toBeNull();
    expect(playlistCurrent(detail(ON_HEAT, []))).toBeNull();
  });

  it.each([
    ['never played', null],
    ['on a title that has left', { itemKey: 'movie:gone', episodeId: null }],
  ])('plays one %s from the first, which is up next', (_label, cursor) => {
    const started = part(HEAT);

    expect(playlistCurrent(detail(cursor, [started, S01E04]))).toEqual({
      entry: started,
      playLabel: 'Play',
      rowLabel: 'Up next',
    });
  });

  it('resumes a started one, saying how far into the queue it is', () => {
    const episode = part(S01E04);

    expect(playlistCurrent(detail(ON_S01E04, [HEAT, episode]))).toEqual({
      entry: episode,
      playLabel: 'Resume · 2 of 2',
      rowLabel: 'Resume · S01E04',
    });
  });

  it('says a title with no position is up next, an episode by its tag', () => {
    const row = (cursor: PlaylistCursor) =>
      playlistCurrent(detail(cursor, [HEAT, S01E04]))?.rowLabel;

    expect(row(ON_HEAT)).toBe('Up next');
    expect(row(ON_S01E04)).toBe('Up next · S01E04');
  });

  it('names a film by the word alone, since its row is the film’s', () => {
    expect(playlistCurrent(detail(ON_HEAT, [part(HEAT)]))?.rowLabel).toBe(
      'Resume'
    );
  });
});
