// @vitest-environment node
//
// 90, Drive handover, Phase 3 (issue #865): migration 21 adds
// `library_folders.sheet_hash`, the SHA-256 of the **Library sheet** as this
// library last wrote or read it, nullable. A version-20 library migrates in
// place: every folder with no hash, and nothing else about it changed. Real
// SQLite on disk, so the database can be reopened.

import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { openDatabase, type SqliteDatabase } from '.';
import { createSqliteStorage } from '../library';
import { closeTracked, track } from '../test-support/freshStorage/freshStorage';
import { newMovie } from '../test-support/newMovie/newMovie';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { undoMigrationsFrom } from '../test-support/undoMigrationsFrom/undoMigrationsFrom';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

type Row = Record<string, unknown>;

interface TableContent {
  columns: string[];
  rows: Row[];
}

/** Every table's columns and rows, by the table's name. */
function contentOf(db: SqliteDatabase): Record<string, TableContent> {
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
    )
    .all() as { name: string }[];
  return Object.fromEntries(
    tables.map(({ name }) => [
      name,
      {
        columns: (
          db.prepare(`PRAGMA table_info(${name})`).all() as { name: string }[]
        ).map((column) => column.name),
        rows: db.prepare(`SELECT * FROM ${name}`).all() as Row[],
      },
    ])
  );
}

/**
 * A library written before migration 21: a scanned folder holding a film and a
 * show, and a **New folder**, with the version wound back to 20. Answers what
 * the database held as it was closed.
 */
function atVersion20(dbPath: string): Record<string, TableContent> {
  const storage = createSqliteStorage(dbPath);
  const db = openDatabase(dbPath);
  try {
    const films = storage.addLibraryFolder('E:\\Movies');
    storage.addLibraryFolder('E:\\New');
    storage.markScanned([films.id], '2026-10-28T09:30:00.000Z');
    const movie = storage.addMovie(
      newMovie({
        title: 'Heat',
        videoPath: 'Heat (1995)/Heat.mkv',
        videoFolderId: films.id,
      })
    );
    storage.setSourceFolder(movie.id, films.id, 'Heat (1995)');
    const show = storage.addSeries({ title: 'Harbor' });
    storage.setSourceFolder(show.id, films.id, 'Harbor (2020)');
    undoMigrationsFrom(db, 21);
    db.pragma('user_version = 20');
    return contentOf(db);
  } finally {
    db.close();
    storage.close();
  }
}

describe('db: migration 21, a folder’s sheet_hash', () => {
  it('lands a fresh database at version 21 or later with a nullable TEXT sheet_hash', () => {
    const db = track(openDatabase(':memory:'));

    expect(
      Number(db.pragma('user_version', { simple: true }))
    ).toBeGreaterThanOrEqual(21);
    expect(
      db.prepare('PRAGMA table_info(library_folders)').all()
    ).toContainEqual(
      expect.objectContaining({ name: 'sheet_hash', type: 'TEXT', notnull: 0 })
    );
  });

  it('adds the column to a version-20 library, every folder with no hash, and changes nothing else', () => {
    const dbPath = join(sandboxRoot('familyflix-migration-21-'), 'lib.db');
    const before = atVersion20(dbPath);
    const folders = before['library_folders'];
    expect(folders?.rows).toHaveLength(2);

    const db = track(openDatabase(dbPath));
    // What the migrations after 21 add is theirs, not this one's.
    undoMigrationsFrom(db, 22);

    expect(contentOf(db)).toEqual({
      ...before,
      library_folders: {
        columns: [...(folders?.columns ?? []), 'sheet_hash'],
        rows: folders?.rows.map((row) => ({ ...row, sheet_hash: null })),
      },
    });
  });
});
