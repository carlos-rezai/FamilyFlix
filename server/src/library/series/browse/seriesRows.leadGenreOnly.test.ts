// @vitest-environment node
//
// 81, Lead genre only, Phase 4 (issue #767): the Series tab's Genre rows
// follow the switch. On, one Genre row per series, under its **Lead genre**;
// a genre no series leads has no row; the **Other row** is unchanged. Off, as
// today. Real SQLite through the `LibraryStorage` seam.

import { describe, expect, it } from 'vitest';

import type { LibraryStorage } from '../..';
import type { SeriesRowsPayload } from '@/types';
import { freshStorage } from '../../../test-support/freshStorage/freshStorage';

/** Grin filed Comedy, Action, Horror; Fright Night led by Horror; Untitled
 *  under no genre. Action leads nothing. */
function seed(storage: LibraryStorage): void {
  storage.addSeries({ title: 'Grin', genres: ['Comedy', 'Action', 'Horror'] });
  storage.addSeries({ title: 'Fright Night', genres: ['Horror', 'Comedy'] });
  storage.addSeries({ title: 'Untitled', genres: [] });
}

/** Each Genre row as its genre, count and series titles. */
function rowsOf(payload: SeriesRowsPayload) {
  return payload.rows.map((row) => ({
    genre: row.genre,
    count: row.count,
    series: row.series.map((series) => series.title),
  }));
}

/** The Other row as its count and series titles, or `null`. */
function otherOf(payload: SeriesRowsPayload) {
  return payload.other === null
    ? null
    : {
        count: payload.other.count,
        series: payload.other.series.map((series) => series.title),
      };
}

describe('series rows: getSeriesRows under Lead genre only, on', () => {
  it('draws one Genre row per series, under its lead genre', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    const payload = storage.getSeriesRows({ sort: 'a-z' });

    expect(rowsOf(payload)).toEqual([
      { genre: 'Comedy', count: 1, series: ['Grin'] },
      { genre: 'Horror', count: 1, series: ['Fright Night'] },
    ]);
  });

  it('draws no row for a genre no series leads', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    const genres = storage
      .getSeriesRows({ sort: 'a-z' })
      .rows.map((row) => row.genre);

    expect(genres).not.toContain('Action');
  });

  it('leaves the Other row unchanged', () => {
    const storage = freshStorage();
    seed(storage);
    const off = otherOf(storage.getSeriesRows({ sort: 'a-z' }));
    storage.setLeadGenreOnly(true);

    const on = otherOf(storage.getSeriesRows({ sort: 'a-z' }));

    expect(on).toEqual({ count: 1, series: ['Untitled'] });
    expect(on).toEqual(off);
  });
});

describe('series rows: getSeriesRows under Lead genre only, off', () => {
  it('draws a series in every genre it carries, as today', () => {
    const storage = freshStorage();
    seed(storage);

    const payload = storage.getSeriesRows({ sort: 'a-z' });

    expect(rowsOf(payload)).toEqual([
      { genre: 'Comedy', count: 2, series: ['Fright Night', 'Grin'] },
      { genre: 'Horror', count: 2, series: ['Fright Night', 'Grin'] },
      { genre: 'Action', count: 1, series: ['Grin'] },
    ]);
    expect(otherOf(payload)).toEqual({ count: 1, series: ['Untitled'] });
  });
});
