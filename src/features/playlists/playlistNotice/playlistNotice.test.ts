import { describe, it, expect } from 'vitest';

import type { PlaylistItem, PlaylistItemRef } from '@/types';
import { playlistItemKey } from '@/utils';
import {
  addedCountNotice,
  addedNotice,
  deletedNotice,
  playlistItemName,
  removedNotice,
} from './playlistNotice';

/**
 * 89, Playlists, the refactor (issue #860): what a notice says of an edit of a
 * playlist.
 */

const item = (ref: PlaylistItemRef, title: string): PlaylistItem => ({
  key: playlistItemKey(ref),
  ref,
  title,
  year: null,
  seasonCount: null,
  episodeCount: null,
  runtimeMinutes: null,
  art: { titleId: 't1', posterPath: null, backdropPath: null },
});

describe('playlistNotice', () => {
  it('names a movie and a series by title, and a season by its number too', () => {
    const show = { seriesId: 'harbor' };

    expect(
      [
        item({ kind: 'movie', movieId: 'heat' }, 'Heat'),
        item({ kind: 'series', ...show }, 'Harbor & Vine'),
        item({ kind: 'season', ...show, season: 2 }, 'Harbor & Vine'),
      ].map(playlistItemName)
    ).toEqual(['Heat', 'Harbor & Vine', 'Harbor & Vine · Season 2']);
  });

  it('says a title was added, or removed', () => {
    expect(addedNotice('Heat', 'Friday')).toBe('Added “Heat” to “Friday”.');
    expect(removedNotice('Heat', 'Friday')).toBe(
      'Removed “Heat” from “Friday”.'
    );
  });

  it.each([
    [1, 'Added 1 title to “Friday”.'],
    [12, 'Added 12 titles to “Friday”.'],
  ])('counts a Pick of %i', (count, words) => {
    expect(addedCountNotice(count, 'Friday')).toBe(words);
  });

  it('says a playlist was deleted', () => {
    expect(deletedNotice('Friday')).toBe('Deleted “Friday”.');
  });
});
