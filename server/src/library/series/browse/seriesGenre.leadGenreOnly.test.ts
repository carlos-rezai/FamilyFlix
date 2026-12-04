// @vitest-environment node
//
// 81, Lead genre only, Phase 4 (issue #767): the Series Genre page follows
// the switch through the browse alone. On, its grid holds the series the
// Genre leads, its **Genre total** equals that grid and the first **Then
// pill**'s _Any_ count, and a genre no series leads answers an empty page
// rather than an error. Off, as today. Real SQLite through the
// `LibraryStorage` seam.

import { describe, expect, it } from 'vitest';

import type { LibraryStorage } from '../..';
import type { SeriesGenrePayload } from '@/types';
import { freshStorage } from '../../../test-support/freshStorage/freshStorage';

/** Grin filed Comedy, Action, Horror; Laughs led by Comedy; Fright Night
 *  led by Horror. Action leads nothing. */
function seed(storage: LibraryStorage): void {
  storage.addSeries({ title: 'Grin', genres: ['Comedy', 'Action', 'Horror'] });
  storage.addSeries({ title: 'Laughs', genres: ['Comedy', 'Horror'] });
  storage.addSeries({ title: 'Fright Night', genres: ['Horror', 'Comedy'] });
}

/** A payload's series, in the order it carries them. */
function titles(payload: SeriesGenrePayload): string[] {
  return payload.series.map((series) => series.title);
}

describe('series genre reads: getSeriesGenre under Lead genre only, on', () => {
  it('lists the series the Genre leads', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    expect(titles(storage.getSeriesGenre('Comedy', { sort: 'a-z' }))).toEqual([
      'Grin',
      'Laughs',
    ]);
    expect(titles(storage.getSeriesGenre('Horror', { sort: 'a-z' }))).toEqual([
      'Fright Night',
    ]);
  });

  it('answers a Genre total equal to the grid and the Then pill’s Any', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    const page = storage.getSeriesGenre('Comedy');

    expect(page.total).toBe(2);
    expect(page.total).toBe(page.series.length);
    expect(page.total).toBe(storage.listNextSeriesGenres(['Comedy']).total);
  });

  it('answers 0 and no series for a genre no series leads', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    expect(storage.getSeriesGenre('Action')).toEqual({
      genre: 'Action',
      total: 0,
      series: [],
    });
  });
});

describe('series genre reads: getSeriesGenre under Lead genre only, off', () => {
  it('lists every series filed under the Genre, as today', () => {
    const storage = freshStorage();
    seed(storage);

    const comedy = storage.getSeriesGenre('Comedy', { sort: 'a-z' });

    expect(titles(comedy)).toEqual(['Fright Night', 'Grin', 'Laughs']);
    expect(comedy.total).toBe(3);
    expect(storage.getSeriesGenre('Action')).toMatchObject({
      genre: 'Action',
      total: 1,
    });
  });
});
