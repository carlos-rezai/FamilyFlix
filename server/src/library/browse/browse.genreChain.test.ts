// @vitest-environment node
//
// 80 — Second genre, Phase 2: "Horror then Comedy, for movies, end to end"
// (issue #752).
//
// A **Genre chain** keeps a film whose **Genre order** begins with the chain's
// names, in order: `genreChain` on `listMovies`, beside `genre` and never in
// its place. `listNextGenres` answers what a **Then pill** offers: the genres
// at the next rank among the films in the chain, counted. Real SQLite through
// the `LibraryStorage` seam; the gap case uses a file so a second handle can
// spread one film's positions apart.

import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSqliteStorage, type LibraryStorage } from '..';
import { openDatabase } from '../../db';
import {
  closeTracked,
  freshStorage,
  track,
} from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(() => {
  vi.useRealTimers();
  closeTracked();
});

/** The three orders the issue names, one film each. */
function seedHorrorComedy(storage: LibraryStorage): void {
  storage.addMovie(
    newMovie({ title: 'Fright Night', genres: ['Horror', 'Comedy', 'Drama'] })
  );
  storage.addMovie(
    newMovie({ title: 'Scary Movie', genres: ['Comedy', 'Horror'] })
  );
  storage.addMovie(
    newMovie({ title: 'The Others', genres: ['Drama', 'Horror', 'Comedy'] })
  );
}

const titlesOf = (movies: { title: string }[]): string[] =>
  movies.map((movie) => movie.title);

describe('library: listMovies genreChain', () => {
  it('Horror then Comedy keeps a film filed Horror, Comedy, Drama only', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);

    const list = storage.listMovies({
      sort: 'a-z',
      genreChain: ['Horror', 'Comedy'],
    });

    expect(titlesOf(list)).toEqual(['Fright Night']);
    // `genre` alone still matches a genre at any place, as today.
    expect(
      titlesOf(storage.listMovies({ sort: 'a-z', genre: 'Horror' }))
    ).toEqual(['Fright Night', 'Scary Movie', 'The Others']);
  });

  it('a chain of one keeps the films whose first genre it is', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);
    storage.addMovie(newMovie({ title: 'Hellraiser', genres: ['Horror'] }));

    const list = storage.listMovies({ sort: 'a-z', genreChain: ['Horror'] });

    expect(titlesOf(list)).toEqual(['Fright Night', 'Hellraiser']);
  });

  it('keeps a film whose positions have a gap: rank, not position', () => {
    const dbPath = join(sandboxRoot('familyflix-genre-chain-'), 'lib.db');
    const storage = track(createSqliteStorage(dbPath));
    const gapped = storage.addMovie(
      newMovie({ title: 'Gap Film', genres: ['Horror', 'Comedy'] })
    );
    storage.addMovie(
      newMovie({ title: 'Scary Movie', genres: ['Comedy', 'Horror'] })
    );
    const db = track(openDatabase(dbPath));
    db.prepare(
      'UPDATE movie_genres SET position = position * 5 + 3 WHERE movie_id = ?'
    ).run(gapped.id);

    const list = storage.listMovies({
      sort: 'a-z',
      genreChain: ['Horror', 'Comedy'],
    });

    expect(titlesOf(list)).toEqual(['Gap Film']);
  });

  it('ANDs with the search', () => {
    const storage = freshStorage();
    storage.addMovie(
      newMovie({
        title: 'Fright Night',
        synopsis: 'A vampire next door.',
        genres: ['Horror', 'Comedy'],
      })
    );
    storage.addMovie(
      newMovie({
        title: 'Shaun of the Dead',
        synopsis: 'Zombies at the pub.',
        genres: ['Horror', 'Comedy'],
      })
    );
    storage.addMovie(
      newMovie({
        title: 'Nosferatu',
        synopsis: 'A vampire at sea.',
        genres: ['Horror', 'Drama'],
      })
    );

    const list = storage.listMovies({
      sort: 'a-z',
      search: 'vampire',
      genreChain: ['Horror', 'Comedy'],
    });

    expect(titlesOf(list)).toEqual(['Fright Night']);
  });

  it('sorts as asked', () => {
    const storage = freshStorage();
    storage.addMovie(
      newMovie({
        title: 'Alpha',
        year: 1990,
        genres: ['Horror', 'Comedy'],
      })
    );
    storage.addMovie(
      newMovie({
        title: 'Beta',
        year: 2020,
        genres: ['Horror', 'Comedy'],
      })
    );
    storage.addMovie(
      newMovie({ title: 'Gamma', year: 2005, genres: ['Horror', 'Comedy'] })
    );
    storage.addMovie(
      newMovie({ title: 'Delta', year: 2010, genres: ['Comedy', 'Horror'] })
    );

    const chain = ['Horror', 'Comedy'];
    expect(
      titlesOf(storage.listMovies({ sort: 'a-z', genreChain: chain }))
    ).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(
      titlesOf(storage.listMovies({ sort: 'year', genreChain: chain }))
    ).toEqual(['Beta', 'Gamma', 'Alpha']);
  });
});

describe('library: listNextGenres', () => {
  it('counts the genres at the next rank, busiest first then A to Z, with the chain total', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);
    storage.addMovie(
      newMovie({ title: 'Shaun of the Dead', genres: ['Horror', 'Comedy'] })
    );
    storage.addMovie(
      newMovie({ title: 'Nosferatu', genres: ['Horror', 'Drama'] })
    );
    storage.addMovie(
      newMovie({ title: 'Alien', genres: ['Horror', 'Action'] })
    );
    storage.addMovie(newMovie({ title: 'Hellraiser', genres: ['Horror'] }));

    const next = storage.listNextGenres(['Horror']);

    expect(next.total).toBe(5);
    expect(next.genres.map((g) => [g.name, g.count])).toEqual([
      ['Comedy', 2],
      ['Action', 1],
      ['Drama', 1],
    ]);
    expect(next.genres.every((g) => typeof g.id === 'string' && g.id)).toBe(
      true
    );
  });

  it('reads the rank after a longer chain', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);
    storage.addMovie(
      newMovie({ title: 'Shaun of the Dead', genres: ['Horror', 'Comedy'] })
    );

    const next = storage.listNextGenres(['Horror', 'Comedy']);

    expect(next).toEqual({
      total: 2,
      genres: [expect.objectContaining({ name: 'Drama', count: 1 })],
    });
  });

  it('answers an empty list and 0 for a chain no title begins with', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);

    expect(storage.listNextGenres(['Western'])).toEqual({
      total: 0,
      genres: [],
    });
    expect(storage.listNextGenres(['Comedy', 'Drama'])).toEqual({
      total: 0,
      genres: [],
    });
  });
});

describe('library: getGenre with a Second genre', () => {
  it('a pick narrows the titles and keeps the Genre total, and none reads as today', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);

    const payload = storage.getGenre('Horror', {
      sort: 'a-z',
      second: 'Comedy',
    });

    expect(payload.genre).toBe('Horror');
    expect(payload.total).toBe(3);
    expect(titlesOf(payload.movies)).toEqual(['Fright Night']);

    // With no pick it is today's read: the whole Genre, at any place.
    const whole = storage.getGenre('Horror', { sort: 'a-z' });
    expect(whole.total).toBe(3);
    expect(titlesOf(whole.movies)).toEqual([
      'Fright Night',
      'Scary Movie',
      'The Others',
    ]);
  });
});

// 80, Second genre, Phase 4 (issue #754): a **Third genre** extends the chain
// to `[name, second, third]`; the **Genre total** stays the whole Genre's.
describe('library: getGenre with a Third genre', () => {
  it('a third narrows further and keeps the Genre total', () => {
    const storage = freshStorage();
    seedHorrorComedy(storage);
    storage.addMovie(
      newMovie({ title: 'Shaun of the Dead', genres: ['Horror', 'Comedy'] })
    );
    storage.addMovie(
      newMovie({
        title: 'Evil Dead II',
        genres: ['Horror', 'Comedy', 'Action'],
      })
    );

    const payload = storage.getGenre('Horror', {
      sort: 'a-z',
      second: 'Comedy',
      third: 'Drama',
    });

    expect(payload.genre).toBe('Horror');
    expect(payload.total).toBe(5);
    expect(titlesOf(payload.movies)).toEqual(['Fright Night']);
  });
});
