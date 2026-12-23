import { describe, it, expect } from 'vitest';

import { episodeContinueView } from './episodeContinueView';
import { makeEpisodeContinueEntry } from '@/test-support/makeEpisodeContinueEntry/makeEpisodeContinueEntry';
import { gradientFromId } from '@/utils';

describe('episodeContinueView — entry → ContinueCardMovie mapper', () => {
  it('carries the episode id, so the card opens the episode', () => {
    expect(episodeContinueView(makeEpisodeContinueEntry()).id).toBe('e24');
  });

  it('reads the title as Series · SnnEnn', () => {
    expect(episodeContinueView(makeEpisodeContinueEntry()).title).toBe(
      'Harbor & Vine · S02E04'
    );
    expect(
      episodeContinueView(makeEpisodeContinueEntry({ season: 12, number: 13 }))
        .title
    ).toBe('Harbor & Vine · S12E13');
  });

  it('builds the Resume label from the position and the runtime', () => {
    expect(episodeContinueView(makeEpisodeContinueEntry()).resumeLabel).toBe(
      'Resume · 12:00 of 45:00'
    );
  });

  it('builds the Resume label from the position alone for an unknown runtime', () => {
    expect(
      episodeContinueView(
        makeEpisodeContinueEntry({
          runtimeMinutes: null,
          resumePositionSeconds: 300,
        })
      ).resumeLabel
    ).toBe('Resume · 5:00');
  });

  it('serves the series’ poster from the image route as its posterUrl', () => {
    const vm = episodeContinueView(
      makeEpisodeContinueEntry(
        {},
        { posterPath: 'harbor-vine-2019/poster.jpg' }
      )
    );

    expect(vm.posterUrl).toBe('/api/images/harbor-vine-2019/poster.jpg');
  });

  it('gives a null posterUrl to an episode whose series has no poster', () => {
    expect(
      episodeContinueView(makeEpisodeContinueEntry()).posterUrl
    ).toBeNull();
  });

  it('hashes its gradient from the series id, so it wears its show’s colours', () => {
    const vm = episodeContinueView(
      makeEpisodeContinueEntry({}, { id: 'harbor-vine' })
    );
    const { g1, g2 } = gradientFromId('harbor-vine');

    expect([vm.g1, vm.g2]).toEqual([g1, g2]);
  });

  it('fills the progress by the position over the runtime', () => {
    expect(
      episodeContinueView(makeEpisodeContinueEntry()).progress
    ).toBeCloseTo((720 / 2700) * 100);
  });
});
