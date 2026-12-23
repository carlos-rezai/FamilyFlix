// @vitest-environment node
//
// 87, Continue edit, Phase 2 (issue #816): migration 19 adds a nullable
// `continue_removed_at TEXT` to `movies` and to `series`, and backfills
// nothing: a title already in the library was never **Removed from Continue**.
// Real SQLite on disk, so a version-18 library can be wound back and migrated
// in place.

import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { openDatabase, type SqliteDatabase } from '.';
import { createSqliteStorage } from '../library';
import { closeTracked, track } from '../test-support/freshStorage/freshStorage';
import { newMovie } from '../test-support/newMovie/newMovie';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

const TABLES = ['movies', 'series'] as const;

interface ColumnInfo {
  name: string;
  type: string;
  notnull: number;
}

const columnsOf = (db: SqliteDatabase, table: string): ColumnInfo[] =>
  db.prepare(`PRAGMA table_info(${table})`).all() as ColumnInfo[];

/**
 * A library written before migration 19: one movie and one series, then the
 * columns dropped (where they are there) and the version wound back to 18.
 */
function atVersion18(dbPath: string): void {
  const storage = createSqliteStorage(dbPath);
  const db = openDatabase(dbPath);
  try {
    storage.addMovie(newMovie({ title: 'Northwind' }));
    storage.addSeries({ title: 'Harbor & Vine' });
    for (const table of TABLES) {
      if (columnsOf(db, table).some((c) => c.name === 'continue_removed_at')) {
        db.prepare(
          `ALTER TABLE ${table} DROP COLUMN continue_removed_at`
        ).run();
      }
    }
    db.pragma('user_version = 18');
  } finally {
    db.close();
    storage.close();
  }
}

describe('db: migration 19, when a title was removed from Continue', () => {
  it.each(TABLES)(
    'lands a fresh database with a nullable TEXT continue_removed_at on %s',
    (table) => {
      const db = track(openDatabase(':memory:'));

      expect(columnsOf(db, table)).toContainEqual(
        expect.objectContaining({
          name: 'continue_removed_at',
          type: 'TEXT',
          notnull: 0,
        })
      );
    }
  );

  it('leaves it NULL on the rows of a version-18 library', () => {
    const dbPath = join(sandboxRoot('familyflix-migration-19-'), 'lib.db');
    atVersion18(dbPath);

    const db = track(openDatabase(dbPath));

    expect(Number(db.pragma('user_version', { simple: true }))).toBe(19);
    expect(
      db.prepare('SELECT title, continue_removed_at FROM movies').all()
    ).toEqual([{ title: 'Northwind', continue_removed_at: null }]);
    expect(
      db.prepare('SELECT title, continue_removed_at FROM series').all()
    ).toEqual([{ title: 'Harbor & Vine', continue_removed_at: null }]);
  });
});
