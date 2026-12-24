import { describe, it, expect } from 'vitest';

import { makeEpisodeRef } from '@/test-support/makeEpisodeRead/makeEpisodeRead';
import {
  episodeEntry,
  movieEntry,
} from '@/test-support/makeQueueEntry/makeQueueEntry';
import { drawnFromEntry, drawnFromEpisode } from './neighbour';

/**
 * 89, Playlists, the refactor (issue #860): what the **Up next card** draws of
 * a **Neighbour**, from an episode of the show playing and from an entry of the
 * **Playlist queue**.
 */

const LOW_TIDE = { title: 'Low Tide', stillPath: 'harbor/s01e02.jpg' };

describe('drawnFromEpisode', () => {
  it('names an episode by its tag and title, over its Still', () => {
    expect(drawnFromEpisode(makeEpisodeRef(1, 2, LOW_TIDE))).toEqual({
      code: 'S01E02',
      title: 'Low Tide',
      artPath: 'harbor/s01e02.jpg',
      gradientId: 's1e2',
    });
  });

  it('leaves the title out of one that has none', () => {
    expect(drawnFromEpisode(makeEpisodeRef(1, 2)).title).toBeNull();
  });
});

describe('drawnFromEntry', () => {
  it('names an episode under its series’ title, over its Still', () => {
    const entry = episodeEntry('season:harbor:1', 1, 2, {
      episode: makeEpisodeRef(1, 2, LOW_TIDE),
    });

    expect(drawnFromEntry(entry)).toEqual({
      code: 'S01E02',
      title: 'Harbor & Vine · Low Tide',
      artPath: 'harbor/s01e02.jpg',
      gradientId: 's1e2',
    });
  });

  it('names an untitled episode by its series alone', () => {
    const entry = episodeEntry('season:harbor:1', 1, 2);

    expect(drawnFromEntry(entry).title).toBe('Harbor & Vine');
  });

  it('names a film a Movie, over its backdrop', () => {
    const art = {
      titleId: 'heat',
      posterPath: 'heat/poster.jpg',
      backdropPath: 'heat/backdrop.jpg',
    };

    expect(drawnFromEntry(movieEntry('heat', 'Heat', { art }))).toEqual({
      code: 'Movie',
      title: 'Heat',
      artPath: 'heat/backdrop.jpg',
      gradientId: 'heat',
    });
  });
});
