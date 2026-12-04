// @vitest-environment node
//
// 81, Lead genre only, Phase 3 (issue #766): the movies home follows the
// switch through the browse alone. On, a film sits in one Genre row, its
// **Lead genre**'s; a genre no film leads has no row; the **Other row** is
// untouched, and a search for a genre a film carries further down still finds
// it, in its lead row. Real SQLite through the `LibraryStorage` seam.

import { describe, expect, it } from 'vitest';

import type { LibraryStorage } from '..';
import type { HomeRow } from '@/types';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';

/** Grin filed Comedy, Action, Horror; two more led by Comedy and Horror; one
 *  with no genre for the Other row. */
function seed(storage: LibraryStorage): void {
  storage.addMovie(
    newMovie({ title: 'Grin', genres: ['Comedy', 'Action', 'Horror'] })
  );
  storage.addMovie(
    newMovie({ title: 'Scary Movie', genres: ['Comedy', 'Horror'] })
  );
  storage.addMovie(
    newMovie({ title: 'Fright Night', genres: ['Horror', 'Comedy'] })
  );
  storage.addMovie(newMovie({ title: 'Loose Reel', genres: [] }));
}

/** Each row's genre and its films, A to Z within the row. */
function shelves(rows: HomeRow[]): Record<string, string[]> {
  return Object.fromEntries(
    rows.map((row) => [
      row.genre,
      row.movies.map((movie) => movie.title).sort(),
    ])
  );
}

describe('library: getHome under Lead genre only, on', () => {
  it('draws each film in one Genre row, its first genre’s', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    const { rows } = storage.getHome({ sort: 'a-z' });

    expect(shelves(rows)).toEqual({
      Comedy: ['Grin', 'Scary Movie'],
      Horror: ['Fright Night'],
    });
    const all = rows.flatMap((row) => row.movies.map((movie) => movie.title));
    expect(new Set(all).size).toBe(all.length);
  });

  it('counts each row by the films it leads', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    const { rows } = storage.getHome({ sort: 'a-z' });

    expect(rows.map((row) => [row.genre, row.count])).toEqual([
      ['Comedy', 2],
      ['Horror', 1],
    ]);
  });

  it('draws no row for a genre no film leads', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    const { rows } = storage.getHome({ sort: 'a-z' });

    expect(rows.map((row) => row.genre)).not.toContain('Action');
  });

  it('leaves the Other row as it is off', () => {
    const storage = freshStorage();
    seed(storage);
    const off = storage.getHome({ sort: 'a-z' }).other;
    storage.setLeadGenreOnly(true);

    const on = storage.getHome({ sort: 'a-z' }).other;

    expect(on).toEqual(off);
    expect(on?.movies.map((movie) => movie.title)).toEqual(['Loose Reel']);
  });

  it('finds the film on a search for "Horror", in its Comedy row', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    const { rows } = storage.getHome({ sort: 'a-z', search: 'Horror' });

    const byGenre = shelves(rows);
    expect(byGenre.Comedy).toContain('Grin');
    expect(
      rows
        .filter((row) => row.genre !== 'Comedy')
        .flatMap((row) => row.movies.map((movie) => movie.title))
    ).not.toContain('Grin');
  });
});

describe('library: getHome under Lead genre only, off', () => {
  it('draws a film in every genre row it carries, as today', () => {
    const storage = freshStorage();
    seed(storage);

    const { rows } = storage.getHome({ sort: 'a-z' });

    expect(shelves(rows)).toEqual({
      Comedy: ['Fright Night', 'Grin', 'Scary Movie'],
      Horror: ['Fright Night', 'Grin', 'Scary Movie'],
      Action: ['Grin'],
    });
  });
});
