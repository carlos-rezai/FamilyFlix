import { describe, it, expect } from 'vitest';

import { makeEpisode } from '../makeSeriesDetail/makeSeriesDetail';
import { makeEpisodeRead, makeEpisodeRef } from './makeEpisodeRead';

describe('makeEpisodeRef', () => {
  it('names the same episode makeEpisode builds', () => {
    const { id, season, number, title, stillPath } = makeEpisode(2, 5);

    expect(makeEpisodeRef(2, 5)).toEqual({
      id,
      season,
      number,
      title,
      stillPath,
    });
  });

  it('applies overrides over the default', () => {
    expect(makeEpisodeRef(2, 5, { id: 'e25', title: 'Low Tide' })).toEqual({
      id: 'e25',
      season: 2,
      number: 5,
      title: 'Low Tide',
      stillPath: null,
    });
  });
});

describe('makeEpisodeRead', () => {
  it('reads the episode it is given, with no neighbours by default', () => {
    const episode = makeEpisode(1, 1);

    expect(makeEpisodeRead(episode)).toEqual({
      episode,
      series: { id: 'harbor', title: 'Harbor & Vine' },
      previous: null,
      next: null,
    });
  });

  it('takes either neighbour, leaving the other null', () => {
    const next = makeEpisodeRef(1, 2);

    expect(makeEpisodeRead(makeEpisode(1, 1), { next })).toMatchObject({
      previous: null,
      next,
    });
  });
});
