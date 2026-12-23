import { randomUUID } from 'node:crypto';

import type {
  NewPlaylist,
  Playlist,
  PlaylistItemRef,
  PlaylistSummary,
} from '@/types';
import type { SqliteDatabase } from '../../db';

/** What asking for a new **Playlist** came to; only `made` wrote anything. */
export type PlaylistMaking =
  | { kind: 'made'; playlist: Playlist }
  /** An item names a movie or a series the library doesn't hold. */
  | { kind: 'unknown-title' }
  /** Another playlist has the name, whatever its case. */
  | { kind: 'name-taken' };

/** The playlists slice: the household's named, ordered lists of titles. */
export interface PlaylistsRepository {
  listPlaylists(): PlaylistSummary[];
  getPlaylist(id: string): PlaylistSummary | null;
  addPlaylist(input: NewPlaylist): PlaylistMaking;
}

interface PlaylistRow {
  id: string;
  name: string;
  loop: number;
  cursor_item_key: string | null;
  cursor_episode_id: string | null;
  last_played_at: string | null;
  continue_removed_at: string | null;
  created_at: string;
}

/** The table's checks: exactly one id, and a season only beside a series. */
type ItemRow =
  | { movie_id: string; series_id: null; season_number: null }
  | { movie_id: null; series_id: string; season_number: number | null };

function toItem(row: ItemRow): PlaylistItemRef {
  if (row.movie_id !== null) {
    return { kind: 'movie', movieId: row.movie_id };
  }
  return row.season_number === null
    ? { kind: 'series', seriesId: row.series_id }
    : { kind: 'season', seriesId: row.series_id, season: row.season_number };
}

/** A name as uniqueness reads it. SQLite's `NOCASE` folds ASCII alone. */
const folded = (name: string) => name.toLowerCase();

export function createPlaylists(db: SqliteDatabase): PlaylistsRepository {
  const columns = `id, name, loop, cursor_item_key, cursor_episode_id,
    last_played_at, continue_removed_at, created_at`;
  // `rowid` settles two made in one millisecond.
  const selectAll = db.prepare(
    `SELECT ${columns} FROM playlists ORDER BY created_at, rowid`
  );
  const selectOne = db.prepare(`SELECT ${columns} FROM playlists WHERE id = ?`);
  const selectItems = db.prepare(
    `SELECT movie_id, series_id, season_number FROM playlist_items
     WHERE playlist_id = ? ORDER BY position`
  );
  const selectNames = db.prepare('SELECT name FROM playlists');
  const selectMovie = db.prepare('SELECT 1 FROM movies WHERE id = ?');
  const selectSeries = db.prepare('SELECT 1 FROM series WHERE id = ?');
  const insert = db.prepare(
    'INSERT INTO playlists (id, name, created_at) VALUES (?, ?, ?)'
  );
  const insertItem = db.prepare(
    `INSERT INTO playlist_items
       (playlist_id, position, movie_id, series_id, season_number)
     VALUES (?, ?, ?, ?, ?)`
  );

  function toSummary(row: PlaylistRow): PlaylistSummary {
    const items = (selectItems.all(row.id) as ItemRow[]).map(toItem);
    return {
      playlist: {
        id: row.id,
        name: row.name,
        loop: row.loop === 1,
        items,
        cursor:
          row.cursor_item_key === null
            ? null
            : {
                itemKey: row.cursor_item_key,
                episodeId: row.cursor_episode_id,
              },
        lastPlayedAt: row.last_played_at,
        continueRemovedAt: row.continue_removed_at,
        createdAt: row.created_at,
      },
      titleCount: items.length,
    };
  }

  const holds = (item: PlaylistItemRef): boolean =>
    (item.kind === 'movie'
      ? selectMovie.get(item.movieId)
      : selectSeries.get(item.seriesId)) !== undefined;

  const nameTaken = (name: string): boolean =>
    (selectNames.all() as Array<{ name: string }>).some(
      (held) => folded(held.name) === folded(name)
    );

  // The checks and the write in one transaction, so no title goes and no name
  // is taken between them.
  const addPlaylist = db.transaction((input: NewPlaylist): PlaylistMaking => {
    if (!input.items.every(holds)) {
      return { kind: 'unknown-title' };
    }
    if (nameTaken(input.name)) {
      return { kind: 'name-taken' };
    }
    const id = randomUUID();
    insert.run(id, input.name, new Date().toISOString());
    input.items.forEach((item, position) => {
      insertItem.run(
        id,
        position,
        item.kind === 'movie' ? item.movieId : null,
        item.kind === 'movie' ? null : item.seriesId,
        item.kind === 'season' ? item.season : null
      );
    });
    const { playlist } = toSummary(selectOne.get(id) as PlaylistRow);
    return { kind: 'made', playlist };
  });

  return {
    listPlaylists() {
      return (selectAll.all() as PlaylistRow[]).map(toSummary);
    },
    getPlaylist(id) {
      const row = selectOne.get(id) as PlaylistRow | undefined;
      return row === undefined ? null : toSummary(row);
    },
    addPlaylist(input) {
      return addPlaylist(input);
    },
  };
}
