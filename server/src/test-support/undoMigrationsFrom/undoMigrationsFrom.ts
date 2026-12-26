/** What an undo asks of a database: `better-sqlite3`'s handle has it. */
interface UndoableDb {
  prepare(sql: string): {
    all(...params: unknown[]): unknown[];
    run(...params: unknown[]): unknown;
  };
}

/** Drops one column, only where it is there; a missing table has none. */
function dropColumn(db: UndoableDb, table: string, column: string): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as {
    name: string;
  }[];
  if (columns.some(({ name }) => name === column)) {
    db.prepare(`ALTER TABLE ${table} DROP COLUMN ${column}`).run();
  }
}

/** Drops one table, only where it is there. */
function dropTable(db: UndoableDb, table: string): void {
  db.prepare(`DROP TABLE IF EXISTS ${table}`).run();
}

/** What undoes each migration, by its version. A new migration adds its own. */
const UNDO = new Map<number, (db: UndoableDb) => void>([
  [15, (db) => dropTable(db, 'left_out_videos')],
  [16, (db) => dropColumn(db, 'library_folders', 'scanned_at')],
  [
    17,
    (db) => {
      dropColumn(db, 'movies', 'video_quality');
      dropColumn(db, 'episodes', 'video_quality');
    },
  ],
  [18, (db) => dropTable(db, 'fill_records')],
  [
    19,
    (db) => {
      dropColumn(db, 'movies', 'continue_removed_at');
      dropColumn(db, 'series', 'continue_removed_at');
    },
  ],
  [
    20,
    (db) => {
      dropTable(db, 'playlist_items');
      dropTable(db, 'playlists');
    },
  ],
  [21, (db) => dropColumn(db, 'library_folders', 'sheet_hash')],
  [22, (db) => dropTable(db, 'backdrop_clips')],
  [23, (db) => dropTable(db, 'last_sync')],
]);

/**
 * Winds a test's database back to before migration `version`: what it and
 * every later one added is dropped, newest first, each only where it is there.
 * The rows a suite seeded stay. The suite sets `user_version` itself, since
 * the version it stands at is what it is about.
 *
 * It throws on a version it doesn't know, so a suite can't believe a database
 * wound back that wasn't. Older undoings are `db.test.ts`'s own.
 */
export function undoMigrationsFrom(db: UndoableDb, version: number): void {
  if (!UNDO.has(version)) {
    throw new Error(`undoMigrationsFrom: no undoing for migration ${version}`);
  }
  [...UNDO.entries()]
    .filter(([known]) => known >= version)
    .sort(([a], [b]) => b - a)
    .forEach(([, undo]) => undo(db));
}
