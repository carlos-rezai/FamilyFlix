import { describe, it, expect } from 'vitest';

import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import {
  deletedPlaylistOf,
  deletedPlaylistState,
} from './deletedPlaylistState';

/**
 * 89, Playlists, the refactor (issue #860): the playlist a delete on the
 * **Playlist page** hands the Playlists tab, in the location state.
 */
describe('deletedPlaylistState', () => {
  it('is read back as it was', () => {
    const before = makePlaylist({ name: 'Friday', loop: true });

    expect(deletedPlaylistOf(deletedPlaylistState(before))).toEqual(before);
  });

  it.each([null, undefined, {}, { fromStart: true }, 'back'])(
    'reads none off the state %j, another screen’s',
    (state) => {
      expect(deletedPlaylistOf(state)).toBeNull();
    }
  );
});
