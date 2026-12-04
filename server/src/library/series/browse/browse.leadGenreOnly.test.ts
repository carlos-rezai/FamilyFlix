// @vitest-environment node
//
// 81, Lead genre only, Phase 4 (issue #767): "Series alike".
//
// With **Lead genre only** on, a series is in its **Lead genre** alone: the
// series browse's genre clause and its genre counts read the same switch as
// the movie browse, asked per query, so a flip is seen by the next read. Off,
// as today. Real SQLite through the `LibraryStorage` seam, the switch set by
// `setLeadGenreOnly`.

import { describe, expect, it } from 'vitest';

import type { LibraryStorage } from '../..';
import { freshStorage } from '../../../test-support/freshStorage/freshStorage';

/** The series filed Comedy, Action, Horror, and one led by Horror. */
function seed(storage: LibraryStorage): void {
  storage.addSeries({ title: 'Grin', genres: ['Comedy', 'Action', 'Horror'] });
  storage.addSeries({ title: 'Fright Night', genres: ['Horror', 'Comedy'] });
}

/** The series one genre lists, A to Z. */
function listed(storage: LibraryStorage, genre: string): string[] {
  return storage
    .getSeriesGenre(genre, { sort: 'a-z' })
    .series.map((series) => series.title);
}

/** `listSeriesGenres` as name and count. */
function genreCounts(
  storage: LibraryStorage
): { name: string; count: number }[] {
  return storage
    .listSeriesGenres()
    .genres.map(({ name, count }) => ({ name, count }));
}

describe('series browse: Lead genre only, on', () => {
  it('lists the Comedy, Action, Horror series under Comedy alone', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    expect(listed(storage, 'Comedy')).toEqual(['Grin']);
    expect(listed(storage, 'Action')).toEqual([]);
    expect(listed(storage, 'Horror')).toEqual(['Fright Night']);
  });

  it('counts each series once, under its first genre', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    expect(genreCounts(storage)).toEqual([
      { name: 'Comedy', count: 1 },
      { name: 'Horror', count: 1 },
    ]);
  });
});

describe('series browse: Lead genre only, off', () => {
  it('lists a series under every genre it carries, as today', () => {
    const storage = freshStorage();
    seed(storage);

    expect(listed(storage, 'Comedy')).toEqual(['Fright Night', 'Grin']);
    expect(listed(storage, 'Action')).toEqual(['Grin']);
    expect(listed(storage, 'Horror')).toEqual(['Fright Night', 'Grin']);
    expect(genreCounts(storage)).toEqual([
      { name: 'Comedy', count: 2 },
      { name: 'Horror', count: 2 },
      { name: 'Action', count: 1 },
    ]);
  });
});

describe('series browse: Lead genre only, a flip', () => {
  it('is seen by the next read, both ways', () => {
    const storage = freshStorage();
    seed(storage);

    expect(listed(storage, 'Action')).toEqual(['Grin']);
    storage.setLeadGenreOnly(true);
    expect(listed(storage, 'Action')).toEqual([]);
    expect(genreCounts(storage).map((row) => row.name)).toEqual([
      'Comedy',
      'Horror',
    ]);
    storage.setLeadGenreOnly(false);
    expect(listed(storage, 'Action')).toEqual(['Grin']);
    expect(genreCounts(storage)).toHaveLength(3);
  });
});

describe('series browse: Lead genre only, the series total', () => {
  it('is the number of series on the shelf, on or off', () => {
    const storage = freshStorage();
    seed(storage);
    storage.addSeries({ title: 'Untitled', genres: [] });

    expect(storage.listSeriesGenres().total).toBe(3);
    storage.setLeadGenreOnly(true);
    expect(storage.listSeriesGenres().total).toBe(3);
  });
});
