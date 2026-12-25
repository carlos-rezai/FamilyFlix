import type { StoredVideo } from '@/types';

import type { SqliteDatabase } from '../../db';

/** What a **Backdrop clip** is cut for. */
export type ClippedKind = 'movie' | 'series';

/** A title and its **Clip source**, with no **Backdrop clip** of it yet. */
export interface UnclippedTitle extends StoredVideo {
  kind: ClippedKind;
  id: string;
  title: string;
  year: number | null;
}

/** `backdrop_clips`' one reader and writer. */
export interface BackdropClipsRepository {
  /** Movies, then series, each A to Z. */
  unclippedTitles(): UnclippedTitle[];
  clipSourceOf(kind: ClippedKind, id: string): StoredVideo | null;
  backdropClipOf(kind: ClippedKind, id: string): string | null;
  recordBackdropClip(
    kind: ClippedKind,
    id: string,
    source: StoredVideo,
    path: string
  ): void;
}

interface SourceRow {
  video_path: string;
  video_folder_id: string | null;
}

interface UnclippedRow extends SourceRow {
  id: string;
  title: string;
  year: number | null;
}

/** Where a kind's titles (`t`) and their **Clip sources** (`v`) are read. */
interface ClippedTable {
  /** Its column of `backdrop_clips`. */
  column: 'movie_id' | 'series_id';
  /** Each title joined to its Clip source; one with none has no row. */
  titles: string;
}

const CLIPPED_TABLES: Record<ClippedKind, ClippedTable> = {
  movie: {
    column: 'movie_id',
    titles: 'movies t JOIN movies v ON v.id = t.id',
  },
  // The lowest number of the lowest season, the specials after every other.
  series: {
    column: 'series_id',
    titles: `series t JOIN episodes v ON v.id = (
      SELECT e.id FROM episodes e WHERE e.series_id = t.id
      ORDER BY e.season_number < 1, e.season_number, e.episode_number
      LIMIT 1)`,
  },
};

function prepareKind(db: SqliteDatabase, kind: ClippedKind) {
  const { column, titles } = CLIPPED_TABLES[kind];
  // A title's clip, only while it was cut from the source the title has now.
  const currentClip = `c.${column} = t.id
    AND c.video_path = v.video_path
    AND c.video_folder_id IS v.video_folder_id`;
  return {
    selectUnclipped: db.prepare(
      `SELECT t.id, t.title, t.year, v.video_path, v.video_folder_id
       FROM ${titles}
       WHERE NOT EXISTS (SELECT 1 FROM backdrop_clips c WHERE ${currentClip})
       ORDER BY t.title COLLATE NOCASE, t.id`
    ),
    selectSource: db.prepare(
      `SELECT v.video_path, v.video_folder_id FROM ${titles} WHERE t.id = ?`
    ),
    selectClip: db.prepare(
      `SELECT c.path FROM ${titles}
       JOIN backdrop_clips c ON ${currentClip}
       WHERE t.id = ?`
    ),
    upsertClip: db.prepare(
      `INSERT INTO backdrop_clips (${column}, path, video_path, video_folder_id)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(${column}) DO UPDATE SET
         path = excluded.path,
         video_path = excluded.video_path,
         video_folder_id = excluded.video_folder_id`
    ),
  };
}

export function createBackdropClips(
  db: SqliteDatabase
): BackdropClipsRepository {
  const statements = {
    movie: prepareKind(db, 'movie'),
    series: prepareKind(db, 'series'),
  };

  const unclippedOf = (kind: ClippedKind): UnclippedTitle[] =>
    (statements[kind].selectUnclipped.all() as UnclippedRow[]).map((row) => ({
      kind,
      id: row.id,
      title: row.title,
      year: row.year,
      videoPath: row.video_path,
      videoFolderId: row.video_folder_id,
    }));

  return {
    unclippedTitles() {
      return [...unclippedOf('movie'), ...unclippedOf('series')];
    },
    clipSourceOf(kind, id) {
      const row = statements[kind].selectSource.get(id) as
        | SourceRow
        | undefined;
      return row === undefined
        ? null
        : { videoPath: row.video_path, videoFolderId: row.video_folder_id };
    },
    backdropClipOf(kind, id) {
      const row = statements[kind].selectClip.get(id) as
        | { path: string }
        | undefined;
      return row?.path ?? null;
    },
    recordBackdropClip(kind, id, source, path) {
      statements[kind].upsertClip.run(
        id,
        path,
        source.videoPath,
        source.videoFolderId
      );
    },
  };
}
