import { describe, it, expect } from 'vitest';

import { makeEpisode } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import type { SeasonSummary } from '@/types';
import { episodesUpTo } from './episodesUpTo';

/**
 * 88 (Watched edit), Phase 4 (issue #827): **Up to here**, the episodes _Mark
 * everything up to here as watched_ is about, whatever their Status. Season 0
 * and the regular seasons never reach into each other.
 */
function season(number: number, count: number): SeasonSummary {
  const episodes = Array.from({ length: count }, (_, index) =>
    makeEpisode(number, index + 1)
  );
  return { number, episodes, next: episodes[0] ?? null, posterPath: null };
}

/** Three specials, then three seasons of two, as the series read orders them. */
const SEASONS = [season(0, 3), season(1, 2), season(2, 2), season(3, 2)];

const idsUpTo = (episodeId: string) =>
  episodesUpTo(SEASONS, episodeId).map((episode) => episode.id);

describe('episodesUpTo', () => {
  it('reaches back across seasons and includes its own episode, no special with them', () => {
    expect(idsUpTo('s3e1')).toEqual(['s1e1', 's1e2', 's2e1', 's2e2', 's3e1']);
  });

  it('is the first regular episode alone from the first', () => {
    expect(idsUpTo('s1e1')).toEqual(['s1e1']);
  });

  it('is only the specials up to it from a special', () => {
    expect(idsUpTo('s0e2')).toEqual(['s0e1', 's0e2']);
  });
});
