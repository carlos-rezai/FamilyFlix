import { describe, it, expect, vi } from 'vitest';

import {
  makeEpisode,
  makeSeason,
} from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { sectionsFromSeasons } from './playerList';

/**
 * 91, Player list, Phase 2 (issue #883): a show's seasons as the **Player
 * list**'s sections, in the order _Next episode_ walks them.
 */
const SEASONS = [
  makeSeason(0, [{ ...makeEpisode(0, 1), title: 'Pilot reel' }]),
  makeSeason(1, [makeEpisode(1, 1), makeEpisode(1, 2)]),
  makeSeason(2, [{ ...makeEpisode(2, 1), title: 'Low Tide' }]),
];

describe('sectionsFromSeasons', () => {
  it('heads a section per season in series order, Season 0 first', () => {
    const sections = sectionsFromSeasons(SEASONS, 's1e2', vi.fn());

    expect(
      sections.map(({ heading, rows }) => [
        heading,
        rows.map((row) => row.label),
      ])
    ).toEqual([
      ['Season 0', ['S00E01 · Pilot reel']],
      ['Season 1', ['S01E01', 'S01E02']],
      ['Season 2', ['S02E01 · Low Tide']],
    ]);
  });

  it('marks exactly one row, the episode playing, each row under a key of its own', () => {
    const rows = sectionsFromSeasons(SEASONS, 's1e2', vi.fn()).flatMap(
      (section) => section.rows
    );

    expect(rows.filter((row) => row.playing).map((row) => row.label)).toEqual([
      'S01E02',
    ]);
    expect(new Set(rows.map((row) => row.key)).size).toBe(4);
  });

  it('plays a row’s own episode, and nothing before it is asked', () => {
    const play = vi.fn<(episodeId: string) => void>();
    const sections = sectionsFromSeasons(SEASONS, 's1e2', play);
    expect(play).not.toHaveBeenCalled();

    sections[2].rows[0].play();

    expect(play.mock.calls).toEqual([['s2e1']]);
  });

  it('is empty for a show with no seasons', () => {
    expect(sectionsFromSeasons([], 's1e1', vi.fn())).toEqual([]);
  });
});
