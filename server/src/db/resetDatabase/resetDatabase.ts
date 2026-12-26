import type { SqliteDatabase } from '..';

/**
 * Every table **Factory reset** erases, child-first so no foreign key is left
 * pointing at a row already gone: the **Backdrop clips** before their titles,
 * the **Playlist items** before their playlists, the joins, subtitles and
 * Season posters before the titles they hang off, the episodes before their
 * series, and the titles and the **Fill records** before the **Library
 * folders** they were found in. The **Last sync** hangs off nothing.
 */
export const ERASED_TABLES = [
  'last_sync',
  'backdrop_clips',
  'playlist_items',
  'playlists',
  'movie_genres',
  'subtitles',
  'series_genres',
  'season_posters',
  'episode_subtitles',
  'episodes',
  'movies',
  'series',
  'left_out_videos',
  'fill_records',
  'library_folders',
  'settings',
] as const;

/**
 * Every table it keeps: the **Genre pool**, its ids untouched, so nothing is
 * re-seeded. A table a migration adds belongs in one list or the other — the
 * suite's guard refuses one in neither.
 */
export const KEPT_TABLES = ['genres'] as const;

/**
 * Erase every row of every {@link ERASED_TABLES} table in one transaction —
 * all of them or, on any refusal, none. `user_version` is left where the
 * migrations put it, and there is no `VACUUM`: the freed pages stay on the
 * free list for the library that fills them again.
 */
export function resetDatabase(db: SqliteDatabase): void {
  const statements = ERASED_TABLES.map((table) =>
    db.prepare(`DELETE FROM ${table}`)
  );
  db.transaction(() => {
    for (const statement of statements) {
      statement.run();
    }
  })();
}
