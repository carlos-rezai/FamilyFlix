import type { StoredVideo } from '@/types';

import type { SqliteDatabase } from '../../db';

/** What a **Backdrop clip** is cut for: movies, until series join them. */
export type ClippedKind = 'movie';

/** A title and its **Clip source**, with no **Backdrop clip** of it yet. */
export interface UnclippedTitle extends StoredVideo {
  kind: ClippedKind;
  id: string;
  title: string;
  year: number | null;
}

/** `backdrop_clips`' one reader and writer. */
export interface BackdropClipsRepository {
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

/** A movie's clip, only while it was cut from the video the movie has now. */
const CURRENT_MOVIE_CLIP = `c.movie_id = m.id
  AND c.video_path = m.video_path
  AND c.video_folder_id IS m.video_folder_id`;

export function createBackdropClips(
  db: SqliteDatabase
): BackdropClipsRepository {
  const selectUnclippedMovies = db.prepare(
    `SELECT m.id, m.title, m.year, m.video_path, m.video_folder_id
     FROM movies m
     WHERE NOT EXISTS (SELECT 1 FROM backdrop_clips c WHERE ${CURRENT_MOVIE_CLIP})
     ORDER BY m.title COLLATE NOCASE, m.id`
  );
  const selectMovieSource = db.prepare(
    'SELECT video_path, video_folder_id FROM movies WHERE id = ?'
  );
  const selectMovieClip = db.prepare(
    `SELECT c.path FROM movies m
     JOIN backdrop_clips c ON ${CURRENT_MOVIE_CLIP}
     WHERE m.id = ?`
  );
  const upsertMovieClip = db.prepare(
    `INSERT INTO backdrop_clips (movie_id, path, video_path, video_folder_id)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(movie_id) DO UPDATE SET
       path = excluded.path,
       video_path = excluded.video_path,
       video_folder_id = excluded.video_folder_id`
  );

  return {
    unclippedTitles() {
      return (selectUnclippedMovies.all() as UnclippedRow[]).map((row) => ({
        kind: 'movie',
        id: row.id,
        title: row.title,
        year: row.year,
        videoPath: row.video_path,
        videoFolderId: row.video_folder_id,
      }));
    },
    clipSourceOf(_kind, id) {
      const row = selectMovieSource.get(id) as SourceRow | undefined;
      return row === undefined
        ? null
        : { videoPath: row.video_path, videoFolderId: row.video_folder_id };
    },
    backdropClipOf(_kind, id) {
      const row = selectMovieClip.get(id) as { path: string } | undefined;
      return row?.path ?? null;
    },
    recordBackdropClip(_kind, id, source, path) {
      upsertMovieClip.run(id, path, source.videoPath, source.videoFolderId);
    },
  };
}
