import { describe, it, expect } from 'vitest';

import { makeEpisodeContinueEntry } from './makeEpisodeContinueEntry';

describe('makeEpisodeContinueEntry', () => {
  it('builds a part-watched episode and its series, posterless', () => {
    const { series, episode } = makeEpisodeContinueEntry();

    expect(series).toEqual({
      id: 's1',
      title: 'Harbor & Vine',
      posterPath: null,
    });
    expect(episode).toMatchObject({
      id: 'e24',
      seriesId: 's1',
      season: 2,
      number: 4,
      runtimeMinutes: 45,
      resumePositionSeconds: 720,
      status: 'in-progress',
      watched: false,
    });
  });

  it('replaces exactly the episode’s fields named', () => {
    const entry = makeEpisodeContinueEntry({ id: 'l9', number: 9 });

    expect(entry).toEqual({
      ...makeEpisodeContinueEntry(),
      episode: { ...makeEpisodeContinueEntry().episode, id: 'l9', number: 9 },
    });
  });

  it('takes the series’ fields named, the episode’s seriesId following', () => {
    const entry = makeEpisodeContinueEntry({}, { id: 's2' });

    expect(entry.series).toEqual({
      id: 's2',
      title: 'Harbor & Vine',
      posterPath: null,
    });
    expect(entry.episode.seriesId).toBe('s2');
  });
});
