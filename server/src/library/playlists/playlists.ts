import { randomUUID } from 'node:crypto';

import type {
  LibraryQuery,
  NewPlaylist,
  Playlist,
  PlaylistArt,
  PlaylistContinueEntry,
  PlaylistCursor,
  PlaylistDetail,
  PlaylistItem,
  PlaylistItemRef,
  PlaylistItemsAnswer,
  PlaylistSummary,
} from '@/types';
import { playlistCursorOf } from '@/utils/playlistCursorOf/playlistCursorOf';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';
import type { SqliteDatabase } from '../../db';
import {
  playlistQueue,
  type QueueEpisode,
} from './playlistQueue/playlistQueue';

/** What asking for a new **Playlist** came to; only `made` wrote anything. */
export type PlaylistMaking =
  | { kind: 'made'; playlist: Playlist }
  /** An item names a movie or a series the library doesn't hold. */
  | { kind: 'unknown-title' }
  /** Another playlist has the name, whatever its case. */
  | { kind: 'name-taken' };

/** What writing a **Playlist**'s items came to; only `saved` wrote anything. */
export type PlaylistItemsSaving =
  | ({ kind: 'saved' } & PlaylistItemsAnswer)
  | { kind: 'unknown-playlist' }
  /** An item names a movie or a series the library doesn't hold. */
  | { kind: 'unknown-title' };

/** What putting a **Playlist** back came to; only `restored` wrote anything. */
export type PlaylistRestoring =
  | { kind: 'restored'; playlist: Playlist }
  /** Another playlist has taken the name, whatever its case. */
  | { kind: 'name-taken' };

/** What renaming a **Playlist** came to; only `renamed` wrote anything. */
export type PlaylistRenaming =
  | { kind: 'renamed' }
  | { kind: 'unknown-playlist' }
  /** Another playlist has the name, whatever its case. */
  | { kind: 'name-taken' };

/** The playlists slice: the household's named, ordered lists of titles. */
export interface PlaylistsRepository {
  listPlaylists(): PlaylistSummary[];
  /**
   * The **Continue Watching row**'s playlists: those whose **Playlist cursor**
   * is in their queue and that are not **Removed from Continue**, last played
   * first. The query's search narrows them by name, as the Playlists tab's
   * does; a **Rating band** leaves none, since a playlist has no rating.
   */
  continuePlaylists(query: LibraryQuery): PlaylistContinueEntry[];
  getPlaylist(id: string): PlaylistDetail | null;
  addPlaylist(input: NewPlaylist): PlaylistMaking;
  /**
   * The whole list, in order, in place of the one it had. Taking out the title
   * the **Playlist cursor** is on clears it.
   */
  savePlaylistItems(id: string, items: PlaylistItemRef[]): PlaylistItemsSaving;
  /**
   * The whole playlist as it was, less any title deleted meanwhile; one no
   * longer held is made again, with its id and in its old spot.
   */
  restorePlaylist(whole: Playlist): PlaylistRestoring;
  /** Its own name in other capitals is not taken. */
  savePlaylistName(id: string, name: string): PlaylistRenaming;
  /** Turns **Loop** on or off; `false` for a playlist not held. */
  savePlaylistLoop(id: string, loop: boolean): boolean;
  /** Stamps last played at too; `false` for a playlist not held. */
  savePlaylistCursor(id: string, cursor: PlaylistCursor | null): boolean;
  /**
   * Takes it out of the **Continue Watching row** (**Removed from Continue**),
   * or puts it back, its cursor untouched; `false` for a playlist not held.
   */
  setPlaylistContinueRemoved(id: string, removed: boolean): boolean;
  /** Answers it as it was; `null` for a playlist not held. */
  deletePlaylist(id: string): Playlist | null;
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
type ItemRow = {
  title: string;
  year: number | null;
  season_count: number | null;
  episode_count: number | null;
  runtime_minutes: number | null;
  /** A movie's; `null` for a series or a season. */
  resume_position_seconds: number | null;
  poster_path: string | null;
  backdrop_path: string | null;
} & (
  | { movie_id: string; series_id: null; season_number: null }
  | { movie_id: null; series_id: string; season_number: number | null }
);

interface EpisodeRow {
  id: string;
  season_number: number;
  episode_number: number;
  title: string | null;
  still_path: string | null;
  resume_position_seconds: number;
  runtime_minutes: number | null;
}

function toQueueEpisode(row: EpisodeRow): QueueEpisode {
  return {
    id: row.id,
    season: row.season_number,
    number: row.episode_number,
    title: row.title,
    stillPath: row.still_path,
    resumePositionSeconds: row.resume_position_seconds,
    runtimeMinutes: row.runtime_minutes,
  };
}

function toItem(row: ItemRow): PlaylistItemRef {
  if (row.movie_id !== null) {
    return { kind: 'movie', movieId: row.movie_id };
  }
  return row.season_number === null
    ? { kind: 'series', seriesId: row.series_id }
    : { kind: 'season', seriesId: row.series_id, season: row.season_number };
}

function toArt(row: ItemRow): PlaylistArt {
  return {
    titleId: row.movie_id ?? row.series_id,
    posterPath: row.poster_path,
    backdropPath: row.backdrop_path,
  };
}

function toListItem(row: ItemRow): PlaylistItem {
  const ref = toItem(row);
  return {
    key: playlistItemKey(ref),
    ref,
    title: row.title,
    year: row.year,
    seasonCount: row.season_count,
    episodeCount: row.episode_count,
    runtimeMinutes: row.runtime_minutes,
    art: toArt(row),
  };
}

/**
 * Whether the reads show an item: all but a season with no episodes left, which
 * stays in the stored list and is back when an episode is.
 */
const isShown = ({ ref, episodeCount }: PlaylistItem): boolean =>
  ref.kind !== 'season' || episodeCount !== 0;

/** The known runtimes added up, or `null` when none is known. */
function totalRuntime(items: PlaylistItem[]): number | null {
  const known = items.flatMap(({ runtimeMinutes }) => runtimeMinutes ?? []);
  return known.length === 0
    ? null
    : known.reduce((total, minutes) => total + minutes, 0);
}

/** How many titles a **Poster collage** draws. */
const COLLAGE_TITLES = 4;

/** A name as uniqueness reads it. SQLite's `NOCASE` folds ASCII alone. */
const folded = (name: string) => name.toLowerCase();

export function createPlaylists(db: SqliteDatabase): PlaylistsRepository {
  const columns = `id, name, loop, cursor_item_key, cursor_episode_id,
    last_played_at, continue_removed_at, created_at`;
  // `rowid` settles two made in one millisecond.
  const selectAll = db.prepare(
    `SELECT ${columns} FROM playlists ORDER BY created_at, rowid`
  );
  // A removal lasts until the playlist is next played.
  const selectContinue = db.prepare(
    `SELECT ${columns} FROM playlists
     WHERE cursor_item_key IS NOT NULL
       AND (continue_removed_at IS NULL OR last_played_at > continue_removed_at)
     ORDER BY last_played_at DESC, rowid`
  );
  const selectOne = db.prepare(`SELECT ${columns} FROM playlists WHERE id = ?`);
  // Season 0 counts as any season does, as on the series page. A `SUM` passes
  // over an unknown runtime, and is `null` over nothing else.
  const ofItem = `FROM episodes e WHERE e.series_id = i.series_id
    AND (i.season_number IS NULL OR e.season_number = i.season_number)`;
  const selectItems = db.prepare(
    `SELECT i.movie_id, i.series_id, i.season_number,
       COALESCE(m.title, s.title) AS title,
       COALESCE(m.year, s.year) AS year,
       CASE WHEN i.series_id IS NOT NULL AND i.season_number IS NULL
         THEN (SELECT COUNT(DISTINCT e.season_number) ${ofItem})
       END AS season_count,
       CASE WHEN i.series_id IS NOT NULL
         THEN (SELECT COUNT(*) ${ofItem})
       END AS episode_count,
       CASE WHEN i.series_id IS NULL THEN m.runtime_minutes
         ELSE (SELECT SUM(e.runtime_minutes) ${ofItem})
       END AS runtime_minutes,
       m.resume_position_seconds,
       COALESCE(m.poster_path, p.poster_path, s.poster_path) AS poster_path,
       COALESCE(m.backdrop_path, s.backdrop_path) AS backdrop_path
     FROM playlist_items i
     LEFT JOIN movies m ON m.id = i.movie_id
     LEFT JOIN series s ON s.id = i.series_id
     LEFT JOIN season_posters p
       ON p.series_id = i.series_id AND p.season_number = i.season_number
     WHERE i.playlist_id = ? ORDER BY i.position`
  );
  // Series order; the queue moves a whole series' specials last.
  const selectEpisodes = db.prepare(
    `SELECT id, season_number, episode_number, title, still_path,
       resume_position_seconds, runtime_minutes
     FROM episodes
     WHERE series_id = @seriesId
       AND (@season IS NULL OR season_number = @season)
     ORDER BY season_number, episode_number`
  );
  const selectNames = db.prepare('SELECT id, name FROM playlists');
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
  const deleteItems = db.prepare(
    'DELETE FROM playlist_items WHERE playlist_id = ?'
  );
  // Its items go with it, by the schema's cascade.
  const deleteOne = db.prepare('DELETE FROM playlists WHERE id = ?');

  const updateName = db.prepare('UPDATE playlists SET name = ? WHERE id = ?');
  const updateLoop = db.prepare('UPDATE playlists SET loop = ? WHERE id = ?');
  const updateCursor = db.prepare(
    `UPDATE playlists
     SET cursor_item_key = ?, cursor_episode_id = ?, last_played_at = ?
     WHERE id = ?`
  );
  const clearCursor = db.prepare(
    `UPDATE playlists
     SET cursor_item_key = NULL, cursor_episode_id = NULL
     WHERE id = ?`
  );
  const updateContinueRemoved = db.prepare(
    'UPDATE playlists SET continue_removed_at = ? WHERE id = ?'
  );
  const updateWhole = db.prepare(
    `UPDATE playlists
     SET name = ?, loop = ?, cursor_item_key = ?, cursor_episode_id = ?,
       last_played_at = ?, continue_removed_at = ?
     WHERE id = ?`
  );

  const itemRows = (id: string) => selectItems.all(id) as ItemRow[];

  function episodesOf(row: ItemRow): QueueEpisode[] {
    if (row.series_id === null) {
      return [];
    }
    const episodes = selectEpisodes.all({
      seriesId: row.series_id,
      season: row.season_number,
    }) as EpisodeRow[];
    return episodes.map(toQueueEpisode);
  }

  /** All of the detail but the queue, which the list has no use for. */
  function toListing(
    row: PlaylistRow,
    rows: ItemRow[]
  ): Omit<PlaylistDetail, 'queue'> {
    const stored = rows.map(toListItem);
    const items = stored.filter(isShown);
    return {
      playlist: {
        id: row.id,
        name: row.name,
        loop: row.loop === 1,
        items: stored.map(({ ref }) => ref),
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
      runtimeMinutes: totalRuntime(items),
      collage: items.slice(0, COLLAGE_TITLES).map(({ art }) => art),
      items,
    };
  }

  function toDetail(row: PlaylistRow): PlaylistDetail {
    const rows = itemRows(row.id);
    return {
      ...toListing(row, rows),
      queue: playlistQueue(
        rows.map((itemRow) => ({
          item: toListItem(itemRow),
          resumePositionSeconds: itemRow.resume_position_seconds ?? 0,
          episodes: episodesOf(itemRow),
        }))
      ),
    };
  }

  function toSummary(row: PlaylistRow): PlaylistSummary {
    const { playlist, titleCount, runtimeMinutes, collage } = toListing(
      row,
      itemRows(row.id)
    );
    return { playlist, titleCount, runtimeMinutes, collage };
  }

  function getPlaylist(id: string): PlaylistDetail | null {
    const row = selectOne.get(id) as PlaylistRow | undefined;
    return row === undefined ? null : toDetail(row);
  }

  /** `null` for a playlist whose cursor isn't in its queue: not started. */
  function toContinueEntry(row: PlaylistRow): PlaylistContinueEntry | null {
    const { playlist, collage, queue } = toDetail(row);
    const { id, name, cursor } = playlist;
    const index = queue.findIndex((entry) => {
      const { itemKey, episodeId } = playlistCursorOf(entry);
      return itemKey === cursor?.itemKey && episodeId === cursor.episodeId;
    });
    return index === -1
      ? null
      : {
          id,
          name,
          collage,
          current: queue[index],
          position: index + 1,
          total: queue.length,
        };
  }

  function insertItems(id: string, items: PlaylistItemRef[]): void {
    items.forEach((item, position) => {
      insertItem.run(
        id,
        position,
        item.kind === 'movie' ? item.movieId : null,
        item.kind === 'movie' ? null : item.seriesId,
        item.kind === 'season' ? item.season : null
      );
    });
  }

  const holds = (item: PlaylistItemRef): boolean =>
    (item.kind === 'movie'
      ? selectMovie.get(item.movieId)
      : selectSeries.get(item.seriesId)) !== undefined;

  /** Whether a playlist other than `ownId`'s has the name. */
  const nameTaken = (name: string, ownId?: string): boolean =>
    (selectNames.all() as Array<{ id: string; name: string }>).some(
      (held) => held.id !== ownId && folded(held.name) === folded(name)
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
    insertItems(id, input.items);
    const { playlist } = toSummary(selectOne.get(id) as PlaylistRow);
    return { kind: 'made', playlist };
  });

  const savePlaylistItems = db.transaction(
    (id: string, items: PlaylistItemRef[]): PlaylistItemsSaving => {
      const held = selectOne.get(id) as PlaylistRow | undefined;
      if (held === undefined) {
        return { kind: 'unknown-playlist' };
      }
      if (!items.every(holds)) {
        return { kind: 'unknown-title' };
      }
      const { playlist: before } = toSummary(held);
      deleteItems.run(id);
      insertItems(id, items);
      if (
        !items.some((item) => playlistItemKey(item) === held.cursor_item_key)
      ) {
        clearCursor.run(id);
      }
      const detail = toDetail(selectOne.get(id) as PlaylistRow);
      return { kind: 'saved', before, detail };
    }
  );

  const restorePlaylist = db.transaction(
    (whole: Playlist): PlaylistRestoring => {
      const { id, name, loop, items, cursor } = whole;
      if (nameTaken(name, id)) {
        return { kind: 'name-taken' };
      }
      if (selectOne.get(id) === undefined) {
        insert.run(id, name, whole.createdAt);
      }
      updateWhole.run(
        name,
        loop ? 1 : 0,
        cursor?.itemKey ?? null,
        cursor?.episodeId ?? null,
        whole.lastPlayedAt,
        whole.continueRemovedAt,
        id
      );
      deleteItems.run(id);
      insertItems(id, items.filter(holds));
      const { playlist } = toSummary(selectOne.get(id) as PlaylistRow);
      return { kind: 'restored', playlist };
    }
  );

  const savePlaylistName = db.transaction(
    (id: string, name: string): PlaylistRenaming => {
      if (selectOne.get(id) === undefined) {
        return { kind: 'unknown-playlist' };
      }
      if (nameTaken(name, id)) {
        return { kind: 'name-taken' };
      }
      updateName.run(name, id);
      return { kind: 'renamed' };
    }
  );

  const deletePlaylist = db.transaction((id: string): Playlist | null => {
    const held = selectOne.get(id) as PlaylistRow | undefined;
    if (held === undefined) {
      return null;
    }
    const { playlist: before } = toSummary(held);
    deleteOne.run(id);
    return before;
  });

  return {
    listPlaylists() {
      return (selectAll.all() as PlaylistRow[]).map(toSummary);
    },
    continuePlaylists({ search = '', ratingBand }) {
      if (ratingBand !== undefined) {
        return [];
      }
      const term = folded(search.trim());
      return (selectContinue.all() as PlaylistRow[])
        .filter(({ name }) => folded(name).includes(term))
        .flatMap((row) => toContinueEntry(row) ?? []);
    },
    getPlaylist,
    addPlaylist(input) {
      return addPlaylist(input);
    },
    savePlaylistItems(id, items) {
      return savePlaylistItems(id, items);
    },
    restorePlaylist(whole) {
      return restorePlaylist(whole);
    },
    savePlaylistName(id, name) {
      return savePlaylistName(id, name);
    },
    savePlaylistLoop(id, loop) {
      return updateLoop.run(loop ? 1 : 0, id).changes > 0;
    },
    savePlaylistCursor(id, cursor) {
      const { changes } = updateCursor.run(
        cursor?.itemKey ?? null,
        cursor?.episodeId ?? null,
        new Date().toISOString(),
        id
      );
      return changes > 0;
    },
    setPlaylistContinueRemoved(id, removed) {
      const stamp = removed ? new Date().toISOString() : null;
      return updateContinueRemoved.run(stamp, id).changes > 0;
    },
    deletePlaylist(id) {
      return deletePlaylist(id);
    },
  };
}
