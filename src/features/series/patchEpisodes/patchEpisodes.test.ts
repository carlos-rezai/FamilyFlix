import { describe, it, expect } from 'vitest';

import { makeSeriesDetail } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { withWatchMark } from '@/utils';
import type { HeldSeries } from '../useSeriesRead/useSeriesRead';
import { patchEpisodes } from './patchEpisodes';

/**
 * What both series pages draw before a save answers: the held read patched
 * with every Next episode derived again, so the button beside a mark never
 * names an episode the mark has just finished.
 */
const held = (detail = makeSeriesDetail()): HeldSeries => ({
  ...detail,
  id: detail.series.id,
});

describe('patchEpisodes', () => {
  it('replaces every episode the patch answers for, in every season', () => {
    const patched = patchEpisodes(
      held(makeSeriesDetail([['unwatched'], ['in-progress']])),
      (episode) => withWatchMark(episode, 'watched')
    );

    expect(
      patched.seasons.flatMap((season) =>
        season.episodes.map((episode) => episode.status)
      )
    ).toEqual(['watched', 'watched']);
  });

  it('derives each season’s Next episode and the series’ again', () => {
    const before = held(
      makeSeriesDetail([
        ['watched', 'in-progress'],
        ['unwatched', 'unwatched'],
      ])
    );
    expect(before.next?.id).toBe('s1e2');

    const patched = patchEpisodes(before, (episode) =>
      episode.season === 1 ? withWatchMark(episode, 'watched') : episode
    );

    expect(patched.seasons[0].next?.id).toBe('s1e1');
    expect(patched.seasons[1].next?.id).toBe('s2e1');
    expect(patched.next?.id).toBe('s2e1');
  });
});
