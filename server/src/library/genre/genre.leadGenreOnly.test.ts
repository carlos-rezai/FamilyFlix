// @vitest-environment node
//
// 81, Lead genre only, Phase 3 (issue #766): the Genre page follows the
// switch through the browse alone. On, its grid holds the films the Genre
// leads, its **Genre total** equals that grid and the first **Then pill**'s
// _Any_ count, a pick on that pill narrows as before, and a genre no film
// leads answers an empty page rather than an error. Real SQLite through the
// `LibraryStorage` seam.

import { describe, expect, it } from 'vitest';

import type { LibraryStorage } from '..';
import type { GenrePayload } from '@/types';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';

/** Grin filed Comedy, Action, Horror; Scary Movie led by Comedy; Fright
 *  Night led by Horror. Action leads nothing. */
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
}

/** A payload's films, in the order it carries them. */
function titles(payload: GenrePayload): string[] {
  return payload.movies.map((movie) => movie.title);
}

describe('library: getGenre under Lead genre only, on', () => {
  it('lists the films the Genre leads', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    expect(titles(storage.getGenre('Comedy', { sort: 'a-z' }))).toEqual([
      'Grin',
      'Scary Movie',
    ]);
    expect(titles(storage.getGenre('Horror', { sort: 'a-z' }))).toEqual([
      'Fright Night',
    ]);
  });

  it('answers a Genre total equal to the grid and the Then pill’s Any', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    const page = storage.getGenre('Comedy');

    expect(page.total).toBe(2);
    expect(page.total).toBe(page.movies.length);
    expect(page.total).toBe(storage.listNextGenres(['Comedy']).total);
  });

  it('narrows Comedy with: Action as it does off', () => {
    const storage = freshStorage();
    seed(storage);
    const off = titles(storage.getGenre('Comedy', { second: 'Action' }));
    storage.setLeadGenreOnly(true);

    const on = titles(storage.getGenre('Comedy', { second: 'Action' }));

    expect(on).toEqual(['Grin']);
    expect(on).toEqual(off);
  });

  it('answers 0 and no films for a genre no film leads', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    expect(storage.getGenre('Action')).toEqual({
      genre: 'Action',
      total: 0,
      movies: [],
    });
  });
});
