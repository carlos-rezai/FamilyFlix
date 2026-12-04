// @vitest-environment node
//
// 81, Lead genre only, Phase 3 (issue #766): "Movies follow the switch".
//
// With **Lead genre only** on, a film is in its **Lead genre** alone: the
// movie browse's genre filter and `listGenres` both read the switch, asked
// per query, so a flip is seen by the next read. Off, as today. Real SQLite
// through the `LibraryStorage` seam, the switch set by `setLeadGenreOnly`.

import { describe, expect, it } from 'vitest';

import type { LibraryStorage } from '..';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';

/** The film filed Comedy, Action, Horror, and one led by Horror. */
function seed(storage: LibraryStorage): void {
  storage.addMovie(
    newMovie({ title: 'Grin', genres: ['Comedy', 'Action', 'Horror'] })
  );
  storage.addMovie(
    newMovie({ title: 'Fright Night', genres: ['Horror', 'Comedy'] })
  );
}

/** The films one genre lists, A to Z. */
function listed(storage: LibraryStorage, genre: string): string[] {
  return storage.listMovies({ sort: 'a-z', genre }).map((movie) => movie.title);
}

/** `listGenres` as name and count. */
function genreCounts(
  storage: LibraryStorage
): { name: string; count: number }[] {
  return storage.listGenres().map(({ name, count }) => ({ name, count }));
}

describe('library: listMovies under Lead genre only, on', () => {
  it('lists the Comedy, Action, Horror film under Comedy alone', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    expect(listed(storage, 'Comedy')).toEqual(['Grin']);
    expect(listed(storage, 'Action')).toEqual([]);
    expect(listed(storage, 'Horror')).toEqual(['Fright Night']);
  });

  it('counts each film once, under its first genre, in listGenres', () => {
    const storage = freshStorage();
    seed(storage);
    storage.setLeadGenreOnly(true);

    expect(genreCounts(storage)).toEqual([
      { name: 'Comedy', count: 1 },
      { name: 'Horror', count: 1 },
    ]);
  });
});

describe('library: listMovies under Lead genre only, off', () => {
  it('lists a film under every genre it carries, as today', () => {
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

describe('library: listMovies under Lead genre only, a flip', () => {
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

describe('library: countMovies under Lead genre only, All Genres’ total', () => {
  it('is the number of films on the shelf, on or off', () => {
    const storage = freshStorage();
    seed(storage);
    storage.addMovie(newMovie({ title: 'Untitled', genres: [] }));

    expect(storage.countMovies()).toBe(3);
    storage.setLeadGenreOnly(true);
    expect(storage.countMovies()).toBe(3);
  });
});
