// @vitest-environment node
//
// The **Genre chain**'s SQL, spelled once for both browses: the clause keeps
// only the titles whose **Genre order** begins with the chain, by rank. Seeded
// through the `LibraryStorage` seam on a file, then read by a second handle,
// as the browse chain suites spread a title's positions.

import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createSqliteStorage, type LibraryStorage } from '..';
import { openDatabase, type SqliteDatabase } from '../../db';
import {
  closeTracked,
  track,
} from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import {
  genreChainSql,
  genreCountsSql,
  genreMemberSql,
  rankedGenresSql,
} from './genreChainSql';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

/** A small library of both kinds, and a second handle to read it with. */
function library(): { storage: LibraryStorage; db: SqliteDatabase } {
  const dbPath = join(sandboxRoot('familyflix-chain-sql-'), 'lib.db');
  const storage = track(createSqliteStorage(dbPath));
  storage.addMovie(
    newMovie({ title: 'Fright Night', genres: ['Horror', 'Comedy', 'Drama'] })
  );
  storage.addMovie(
    newMovie({ title: 'Scary Movie', genres: ['Comedy', 'Horror'] })
  );
  storage.addSeries({ title: 'Fright Hall', genres: ['Horror', 'Comedy'] });
  storage.addSeries({ title: 'Scary Street', genres: ['Comedy', 'Horror'] });
  return { storage, db: track(openDatabase(dbPath)) };
}

/** The titles of one kind the chain's clause keeps, A to Z. */
function kept(
  db: SqliteDatabase,
  kind: 'movie' | 'series',
  chain: string[]
): string[] {
  const { clause, params } = genreChainSql(kind, chain);
  const from = kind === 'movie' ? 'movies m' : 'series s';
  const alias = kind === 'movie' ? 'm' : 's';
  const rows = db
    .prepare(
      `SELECT ${alias}.title AS title FROM ${from} ` +
        `WHERE ${clause} ORDER BY ${alias}.title`
    )
    .all(...params) as { title: string }[];
  return rows.map((row) => row.title);
}

describe('genreChainSql', () => {
  it('keeps only the films that begin with the chain', () => {
    const { db } = library();

    expect(kept(db, 'movie', ['Horror', 'Comedy'])).toEqual(['Fright Night']);
    expect(kept(db, 'movie', ['Comedy'])).toEqual(['Scary Movie']);
  });

  it('keeps only the series that begin with the chain', () => {
    const { db } = library();

    expect(kept(db, 'series', ['Horror', 'Comedy'])).toEqual(['Fright Hall']);
    expect(kept(db, 'series', ['Comedy', 'Horror'])).toEqual(['Scary Street']);
  });

  it('keeps a title whose positions have a gap: rank, not position', () => {
    const { db } = library();
    db.prepare('UPDATE movie_genres SET position = position * 5 + 3').run();
    db.prepare('UPDATE series_genres SET position = position * 5 + 3').run();

    expect(kept(db, 'movie', ['Horror', 'Comedy'])).toEqual(['Fright Night']);
    expect(kept(db, 'series', ['Horror', 'Comedy'])).toEqual(['Fright Hall']);
  });

  it('answers a name then its rank per term, and nothing for no chain', () => {
    expect(genreChainSql('movie', ['Horror', 'Comedy']).params).toEqual([
      'Horror',
      0,
      'Comedy',
      1,
    ]);
    expect(genreChainSql('series', [])).toEqual({ clause: '', params: [] });
  });
});

describe('rankedGenresSql', () => {
  it('ranks each title’s genres from 0, in its Genre order', () => {
    const { db } = library();

    const rows = db
      .prepare(
        `SELECT name, rank FROM (${rankedGenresSql('movie')}) ` +
          'ORDER BY title_id, rank'
      )
      .all() as { name: string; rank: number }[];

    expect(
      rows
        .filter((row) => row.rank === 0)
        .map((row) => row.name)
        .sort()
    ).toEqual(['Comedy', 'Horror']);
    expect(rows.map((row) => row.rank).sort()).toEqual([0, 0, 1, 1, 2]);
  });
});

/**
 * Three films for **Lead genre only**: one filed Comedy, Action, Horror, one
 * led by Horror, one by Comedy. Action and Drama lead nothing.
 */
function leadLibrary(): SqliteDatabase {
  const dbPath = join(sandboxRoot('familyflix-lead-sql-'), 'lib.db');
  const storage = track(createSqliteStorage(dbPath));
  storage.addMovie(
    newMovie({ title: 'Grin', genres: ['Comedy', 'Action', 'Horror'] })
  );
  storage.addMovie(
    newMovie({ title: 'Fright Night', genres: ['Horror', 'Comedy', 'Drama'] })
  );
  storage.addMovie(
    newMovie({ title: 'Scary Movie', genres: ['Comedy', 'Horror'] })
  );
  return track(openDatabase(dbPath));
}

/** The films the membership clause keeps for one genre, A to Z. */
function members(
  db: SqliteDatabase,
  name: string,
  leadGenreOnly: boolean
): string[] {
  const { clause, params } = genreMemberSql('movie', name, leadGenreOnly);
  const rows = db
    .prepare(
      `SELECT m.title AS title FROM movies m WHERE ${clause} ORDER BY m.title`
    )
    .all(...params) as { title: string }[];
  return rows.map((row) => row.title);
}

/** The genre counts, as name and count, in the order the SQL answers them. */
function counts(
  db: SqliteDatabase,
  leadGenreOnly: boolean
): { name: string; count: number }[] {
  const rows = db.prepare(genreCountsSql('movie', leadGenreOnly)).all() as {
    id: string;
    name: string;
    count: number;
  }[];
  return rows.map(({ name, count }) => ({ name, count }));
}

describe('genreMemberSql', () => {
  it('off, keeps a film filed under the genre at any place', () => {
    const db = leadLibrary();

    expect(members(db, 'Horror', false)).toEqual([
      'Fright Night',
      'Grin',
      'Scary Movie',
    ]);
    expect(members(db, 'Action', false)).toEqual(['Grin']);
  });

  it('on, keeps a film only under its first genre', () => {
    const db = leadLibrary();

    expect(members(db, 'Comedy', true)).toEqual(['Grin', 'Scary Movie']);
    expect(members(db, 'Horror', true)).toEqual(['Fright Night']);
    expect(members(db, 'Action', true)).toEqual([]);
  });

  it('on, ranks a film whose positions have a gap by their order', () => {
    const db = leadLibrary();
    db.prepare('UPDATE movie_genres SET position = position * 5 + 3').run();

    expect(members(db, 'Comedy', true)).toEqual(['Grin', 'Scary Movie']);
    expect(members(db, 'Horror', true)).toEqual(['Fright Night']);
  });
});

describe('genreCountsSql', () => {
  it('off, counts a film under each genre it carries', () => {
    const db = leadLibrary();

    expect(counts(db, false)).toEqual([
      { name: 'Comedy', count: 3 },
      { name: 'Horror', count: 3 },
      { name: 'Action', count: 1 },
      { name: 'Drama', count: 1 },
    ]);
  });

  it('on, counts a film under its first genre only', () => {
    const db = leadLibrary();

    expect(counts(db, true)).toEqual([
      { name: 'Comedy', count: 2 },
      { name: 'Horror', count: 1 },
    ]);
  });

  it('on, leaves out a genre no film leads', () => {
    const db = leadLibrary();

    const names = counts(db, true).map((row) => row.name);
    expect(names).not.toContain('Action');
    expect(names).not.toContain('Drama');
  });
});
