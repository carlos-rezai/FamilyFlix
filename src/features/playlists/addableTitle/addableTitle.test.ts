import { describe, it, expect } from 'vitest';

import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makeSeries } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { addableMovie, addableSeries, matchingTitles } from './addableTitle';

/**
 * 89, Playlists, Phase 10 (issue #850): a movie or a series as the **Add titles
 * dialog** lists it, and the search over them.
 */
describe('addableTitle', () => {
  it('draws a movie over its year and length, whichever are known', () => {
    const sub = (year: number | null, runtimeMinutes: number | null) =>
      addableMovie(makeMovie({ year, runtimeMinutes })).sub;

    expect(sub(1995, 170)).toBe('1995 · 2h 50m');
    expect(sub(1995, null)).toBe('1995');
    expect(sub(null, 170)).toBe('2h 50m');
    expect(sub(null, null)).toBe('');
  });

  it('draws a series over its Year range', () => {
    const sub = (year: number | null, endYear: number | null) =>
      addableSeries(makeSeries({ year, endYear })).sub;

    expect(sub(2019, 2023)).toBe('2019–2023');
    expect(sub(2021, null)).toBe('2021–');
    expect(sub(null, null)).toBe('');
  });

  it('matches a title whatever the case and the spaces around it', () => {
    const titles = [
      addableMovie(makeMovie({ title: 'Heat' })),
      addableSeries(makeSeries({ title: 'Harbor & Vine' })),
    ];
    const found = (query: string) =>
      matchingTitles(titles, query).map(({ item }) => item.title);

    expect(found(' HEA ')).toEqual(['Heat']);
    expect(found('  ')).toEqual(['Heat', 'Harbor & Vine']);
    expect(found('zz')).toEqual([]);
  });
});
