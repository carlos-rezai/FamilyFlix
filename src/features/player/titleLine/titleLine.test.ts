import { describe, it, expect } from 'vitest';

import { makeEpisodeRef } from '@/test-support/makeEpisodeRead/makeEpisodeRead';
import { titleLine } from './titleLine';

/**
 * 91, Player list, Phase 2 (issue #883): the **Title line**'s words, the
 * player's top bar's and, without the show's name, a **Player list** row's.
 */
const AUCTION = makeEpisodeRef(2, 4, { title: 'The Auction' });

describe('titleLine', () => {
  it('is a film’s title alone', () => {
    expect(titleLine('Heat', null)).toBe('Heat');
  });

  it('is an episode’s show, its tag and its title', () => {
    expect(titleLine('Harbor & Vine', AUCTION)).toBe(
      'Harbor & Vine · S02E04 · The Auction'
    );
  });

  it.each([null, ''])('ends at the tag for an episode titled %j', (title) => {
    expect(titleLine('Harbor & Vine', makeEpisodeRef(2, 4, { title }))).toBe(
      'Harbor & Vine · S02E04'
    );
  });

  it('starts at the tag without the show', () => {
    expect(titleLine(null, AUCTION)).toBe('S02E04 · The Auction');
    expect(titleLine(null, makeEpisodeRef(0, 1))).toBe('S00E01');
  });
});
