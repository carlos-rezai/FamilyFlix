// @vitest-environment node
//
// 92, Moving backdrop, Phase 2 (issue #891): migration 22 adds
// `backdrop_clips`, each **Backdrop clip**'s row: exactly one of a movie and a
// series, at most one row each, the clip's **Stored path** and the video it
// was cut from. A row goes with its title. A library written at version 21
// migrates in place, with no clip and _Moving backdrop_ off. Real SQLite on
// disk, so the database can be reopened.

import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { openDatabase, type SqliteDatabase } from '.';
import { createSqliteStorage } from '../library';
import { closeTracked, track } from '../test-support/freshStorage/freshStorage';
import { newMovie } from '../test-support/newMovie/newMovie';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { undoMigrationsFrom } from '../test-support/undoMigrationsFrom/undoMigrationsFrom';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

const NOW = '2026-12-25T10:00:00.000Z';

const clipCount = (db: SqliteDatabase): number =>
  (
    db.prepare('SELECT COUNT(*) AS n FROM backdrop_clips').get() as {
      n: number;
    }
  ).n;

describe('db: migration 22, an existing library', () => {
  it('upgrades a version-21 library: its titles kept, no clip, Moving backdrop off', () => {
    const dbPath = join(sandboxRoot('familyflix-migration-22-'), 'lib.db');
    const before = createSqliteStorage(dbPath);
    const { id } = before.addMovie(newMovie({ title: 'Solo' }));
    before.close();
    const old = track(openDatabase(dbPath));
    undoMigrationsFrom(old, 22);
    old.pragma('user_version = 21');
    old.close();

    const storage = track(createSqliteStorage(dbPath));
    const db = track(openDatabase(dbPath));

    expect(
      Number(db.pragma('user_version', { simple: true }))
    ).toBeGreaterThanOrEqual(22);
    expect(clipCount(db)).toBe(0);
    expect(storage.getMovie(id)?.title).toBe('Solo');
    expect(storage.settings().movingBackdrop).toBe(false);
  });
});

describe('db: migration 22, backdrop_clips', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = track(openDatabase(':memory:'));
    db.prepare(
      `INSERT INTO movies (id, title, video_path, created_at, updated_at)
       VALUES ('solo', 'Solo', 'solo/Solo.mkv', ?, ?)`
    ).run(NOW, NOW);
    db.prepare(
      `INSERT INTO series (id, title, created_at, updated_at)
       VALUES ('tidewater', 'Tidewater', ?, ?)`
    ).run(NOW, NOW);
  });

  const insert = (movieId: string | null, seriesId: string | null) =>
    db
      .prepare(
        `INSERT INTO backdrop_clips (movie_id, series_id, path, video_path)
         VALUES (?, ?, 'a/backdrop.clip.mp4', 'a/a.mkv')`
      )
      .run(movieId, seriesId);

  it.each([
    ['movie', 'movies', 'solo', null],
    ['series', 'series', null, 'tidewater'],
  ])('a row goes with its %s', (_, table, movieId, seriesId) => {
    insert(movieId, seriesId);
    expect(clipCount(db)).toBe(1);

    db.prepare(`DELETE FROM ${table}`).run();

    expect(clipCount(db)).toBe(0);
  });

  it('refuses a row of no title, of both, and a second one of a title', () => {
    expect(() => insert(null, null)).toThrow(/CHECK/);
    expect(() => insert('solo', 'tidewater')).toThrow(/CHECK/);
    insert('solo', null);
    expect(() => insert('solo', null)).toThrow(/UNIQUE/);
  });
});
