import { describe, expect, it } from 'vitest';

import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import type { PlaylistDetail, PlaylistItem, PlaylistItemRef } from '@/types';
import { playlistItemKey } from '@/utils';
import { withAddedItems } from './withAddedItems';

const movie = (movieId: string): PlaylistItemRef => ({
  kind: 'movie',
  movieId,
});

const row = (ref: PlaylistItemRef): PlaylistItem => ({
  key: playlistItemKey(ref),
  ref,
  title: 'A title',
  year: null,
  seasonCount: null,
  episodeCount: null,
  runtimeMinutes: 60,
  art: { titleId: 'a', posterPath: null, backdropPath: null },
});

const HEAT = movie('heat');
const JAWS = movie('jaws');
const HIDDEN: PlaylistItemRef = { kind: 'season', seriesId: 's', season: 9 };

/** Holds _Heat_, and a hidden season, which has no row. */
const DETAIL: PlaylistDetail = {
  playlist: makePlaylist({ items: [HEAT, HIDDEN] }),
  titleCount: 1,
  runtimeMinutes: 60,
  collage: [],
  items: [row(HEAT)],
  queue: [],
};

/**
 * 89, Playlists, Phase 11 (issue #851): a **Pick** put in at the end of a
 * playlist, as the page draws it before the server answers.
 */
describe('withAddedItems', () => {
  it('puts the titles after what is there, each with its row', () => {
    const { playlist, items, titleCount, runtimeMinutes } = withAddedItems(
      DETAIL,
      [row(JAWS)]
    );

    expect(playlist.items).toEqual([HEAT, HIDDEN, JAWS]);
    expect(items.map(({ ref }) => ref)).toEqual([HEAT, JAWS]);
    expect({ titleCount, runtimeMinutes }).toEqual({
      titleCount: 2,
      runtimeMinutes: 120,
    });
  });

  it('leaves out a title already in', () => {
    const { playlist, items } = withAddedItems(DETAIL, [row(HEAT), row(JAWS)]);

    expect(playlist.items).toEqual([HEAT, HIDDEN, JAWS]);
    expect(items).toHaveLength(2);
  });
});
