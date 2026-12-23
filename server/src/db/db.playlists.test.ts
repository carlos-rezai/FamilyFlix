// @vitest-environment node
//
// 89, Playlists, Phase 2 (issue #837): migration 20 makes `playlists` and
// `playlist_items`. An item is exactly one of a movie and a series, a season
// only of a series, and it goes with its playlist and with its title. The
// cursor names an item and an episode with no foreign key. Real SQLite on
// disk, so a version-19 library can be wound back and migrated in place.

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

const NOW = '2026-12-01T20:00:00.000Z';

interface ItemRow {
  movie: string | null;
  series: string | null;
  season: number | null;
}

function addPlaylist(db: SqliteDatabase, id: string, cursor?: string): void {
  db.prepare(
    `INSERT INTO playlists (id, name, loop, cursor_item_key, cursor_episode_id, created_at)
     VALUES (?, ?, 0, ?, ?, ?)`
  ).run(
    id,
    `Playlist ${id}`,
    cursor ?? null,
    cursor ? 'no-such-episode' : null,
    NOW
  );
}

function addItem(
  db: SqliteDatabase,
  playlistId: string,
  position: number,
  { movie, series, season }: ItemRow
): void {
  db.prepare(
    `INSERT INTO playlist_items (playlist_id, position, movie_id, series_id, season_number)
     VALUES (?, ?, ?, ?, ?)`
  ).run(playlistId, position, movie, series, season);
}

const itemsOf = (db: SqliteDatabase): ItemRow[] =>
  db
    .prepare(
      `SELECT movie_id AS movie, series_id AS series, season_number AS season
       FROM playlist_items ORDER BY playlist_id, position`
    )
    .all() as ItemRow[];

const MOVIE: ItemRow = { movie: 'heat', series: null, season: null };
const SERIES: ItemRow = { movie: null, series: 'harbor', season: null };
const SEASON: ItemRow = { movie: null, series: 'harbor', season: 2 };

describe('db: migration 20, the playlists', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = track(openDatabase(':memory:'));
    db.prepare(
      'INSERT INTO movies (id, title, video_path, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
    ).run('heat', 'Heat', 'heat-1995/heat.mp4', NOW, NOW);
    db.prepare(
      'INSERT INTO series (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)'
    ).run('harbor', 'Harbor & Vine', NOW, NOW);
  });

  it('holds a movie, a whole series and one of its seasons', () => {
    addPlaylist(db, 'p1');

    [MOVIE, SERIES, SEASON].forEach((item, i) => addItem(db, 'p1', i, item));

    expect(itemsOf(db)).toEqual([MOVIE, SERIES, SEASON]);
  });

  it.each<[string, ItemRow]>([
    ['neither a movie nor a series', { ...MOVIE, movie: null }],
    ['both a movie and a series', { ...SERIES, movie: 'heat' }],
    ['a season with no series', { ...MOVIE, season: 1 }],
  ])('refuses an item that is %s', (_, item) => {
    addPlaylist(db, 'p1');

    expect(() => addItem(db, 'p1', 0, item)).toThrow(/CHECK/);
  });

  it('takes a playlist’s items with it, and no other’s', () => {
    addPlaylist(db, 'p1');
    addPlaylist(db, 'p2');
    addItem(db, 'p1', 0, MOVIE);
    addItem(db, 'p2', 0, SERIES);

    db.prepare("DELETE FROM playlists WHERE id = 'p1'").run();

    expect(itemsOf(db)).toEqual([SERIES]);
  });

  it('takes a movie’s item with the movie', () => {
    addPlaylist(db, 'p1');
    addItem(db, 'p1', 0, MOVIE);
    addItem(db, 'p1', 1, SERIES);

    db.prepare("DELETE FROM movies WHERE id = 'heat'").run();

    expect(itemsOf(db)).toEqual([SERIES]);
  });

  it('takes a series’ item and its seasons’ with the series', () => {
    addPlaylist(db, 'p1');
    [MOVIE, SERIES, SEASON].forEach((item, i) => addItem(db, 'p1', i, item));

    db.prepare("DELETE FROM series WHERE id = 'harbor'").run();

    expect(itemsOf(db)).toEqual([MOVIE]);
  });

  it('keeps a cursor on an item and an episode the library does not hold', () => {
    expect(() => addPlaylist(db, 'p1', 'movie:gone')).not.toThrow();
  });
});

describe('db: migration 20 over a version-19 library', () => {
  it('adds both tables, empty, and keeps the titles', () => {
    const dbPath = join(sandboxRoot('familyflix-migration-20-'), 'lib.db');
    const storage = createSqliteStorage(dbPath);
    const old = openDatabase(dbPath);
    try {
      storage.addMovie(newMovie({ title: 'Northwind' }));
      undoMigrationsFrom(old, 20);
      old.pragma('user_version = 19');
    } finally {
      old.close();
      storage.close();
    }

    const db = track(openDatabase(dbPath));

    expect(
      Number(db.pragma('user_version', { simple: true }))
    ).toBeGreaterThanOrEqual(20);
    expect(db.prepare('SELECT * FROM playlists').all()).toEqual([]);
    expect(itemsOf(db)).toEqual([]);
    expect(db.prepare('SELECT title FROM movies').all()).toEqual([
      { title: 'Northwind' },
    ]);
  });
});
