// @vitest-environment node
//
// 87, Continue edit, the refactor (issue #820): the one wind-back the
// migration suites share. It drops what the later migrations added, down to
// the version asked for, and keeps what the earlier ones did.

import { describe, expect, it } from 'vitest';

import { openDatabase, type SqliteDatabase } from '../../db';
import { migrations } from '../../db/migrations';
import { track } from '../freshStorage/freshStorage';
import { undoMigrationsFrom } from './undoMigrationsFrom';

/** What each migration it holds added, as `table` or `table.column`. */
const ADDED: Record<number, string[]> = {
  15: ['left_out_videos'],
  16: ['library_folders.scanned_at'],
  17: ['movies.video_quality', 'episodes.video_quality'],
  18: ['fill_records'],
  19: ['movies.continue_removed_at', 'series.continue_removed_at'],
  20: ['playlists', 'playlist_items'],
  21: ['library_folders.sheet_hash'],
  22: ['backdrop_clips'],
};

const VERSIONS = Object.keys(ADDED).map(Number);

/** Every table, and every column as `table.column`, the database has. */
function shapeOf(db: SqliteDatabase): string[] {
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all() as { name: string }[];
  return tables.flatMap(({ name: table }) => {
    const columns = db.prepare(`PRAGMA table_info(${table})`).all() as {
      name: string;
    }[];
    return [table, ...columns.map(({ name }) => `${table}.${name}`)];
  });
}

describe('undoMigrationsFrom', () => {
  it.each(VERSIONS)(
    'drops what migration %i and every later one added, and nothing older',
    (version) => {
      const db = track(openDatabase(':memory:'));

      undoMigrationsFrom(db, version);

      const shape = shapeOf(db);
      for (const [added, names] of Object.entries(ADDED)) {
        for (const name of names) {
          expect(shape.includes(name), name).toBe(Number(added) < version);
        }
      }
      expect(shape).toContain('movies.title');
    }
  );

  it('undoes what is there and passes over what is already gone', () => {
    const db = track(openDatabase(':memory:'));
    undoMigrationsFrom(db, 17);

    expect(() => undoMigrationsFrom(db, 15)).not.toThrow();
    expect(shapeOf(db)).not.toContain('left_out_videos');
  });

  it('keeps the rows, and leaves the version to the caller', () => {
    const db = track(openDatabase(':memory:'));
    const version = db.pragma('user_version', { simple: true });
    db.prepare(
      'INSERT INTO library_folders (id, path, added_at) VALUES (?, ?, ?)'
    ).run('films', 'E:\\Movies', '2026-10-24T12:00:00.000Z');

    undoMigrationsFrom(db, 15);

    expect(db.prepare('SELECT id FROM library_folders').all()).toEqual([
      { id: 'films' },
    ]);
    expect(db.pragma('user_version', { simple: true })).toBe(version);
  });

  it.each([14, 0, 99])('refuses %i, which it has no undoing for', (version) => {
    const db = track(openDatabase(':memory:'));

    expect(() => undoMigrationsFrom(db, version)).toThrow(String(version));
    expect(shapeOf(db)).toContain('left_out_videos');
  });

  it('knows how to undo the newest migration', () => {
    const newest = Math.max(...migrations.map(({ version }) => version));
    const db = track(openDatabase(':memory:'));

    expect(() => undoMigrationsFrom(db, newest)).not.toThrow();
  });
});
