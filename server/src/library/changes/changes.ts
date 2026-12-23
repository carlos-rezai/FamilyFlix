import type { SqliteDatabase } from '../../db';
import type { WatchStatus } from '@/types';
import { deriveStatus } from '@/utils/watchState/watchState';

/**
 * Told the **Library folders** a write touched, and the titles it touched:
 * the **Library change**.
 */
export type ChangeListener = (folderIds: string[], titleIds: string[]) => void;

/** A write over one title or episode by its id. */
type IdWrite<A extends unknown[], R> = (id: string, ...rest: A) => R;

/** What a **Watch tick** is over: a film, or an episode. */
export type WatchedKind = 'movie' | 'episode';

/**
 * Who hears of a write that changes a **Library sheet** cell, and which write
 * touches which sheet and title: a Movie's or Series' recorded Library folder
 * and the title itself, an Episode's through its series. A title with no
 * folder lies in no sheet, and its write tells no one.
 */
export interface Changes {
  /** Subscribe a listener, answering its unsubscribe. */
  onChange(listener: ChangeListener): () => void;
  /**
   * Tell every listener of the folders given, the absent ones dropped, and of
   * the titles touched; with no folder left, no one is told.
   */
  touch(
    folderIds: ReadonlyArray<string | null>,
    titleIds?: readonly string[]
  ): void;
  /** A Movie's or Series' Library folder, `null` for none. */
  folderOfTitle(id: string): string | null;
  /**
   * A write over one Movie or Series, then its folder and the title touched.
   */
  onTitle<A extends unknown[], R>(write: IdWrite<A, R>): IdWrite<A, R>;
  /**
   * A delete or a clear: the folder read first, while the title is held, then
   * it and the title touched.
   */
  beforeTitle<A extends unknown[], R>(write: IdWrite<A, R>): IdWrite<A, R>;
  /**
   * A write over one Episode, then its series' folder and the series
   * touched.
   */
  onEpisode<A extends unknown[], R>(write: IdWrite<A, R>): IdWrite<A, R>;
  /**
   * A **Watch tick** over a film or an episode: its folder touched only when
   * it crosses a Status, with the film or the episode's series.
   */
  onCrossing(
    kind: WatchedKind,
    write: (id: string, seconds: number) => void
  ): (id: string, seconds: number) => void;
  /** A write answering the title it made, then its folder and it touched. */
  onCreated<A extends unknown[], R extends { id: string }>(
    write: (...args: A) => R
  ): (...args: A) => R;
}

interface FolderRow {
  library_folder_id: string | null;
}

interface WatchRow {
  watched: number;
  resume_position_seconds: number;
}

export function createChanges(db: SqliteDatabase): Changes {
  const listeners = new Set<ChangeListener>();
  const selectTitleFolder = db.prepare<[string, string], FolderRow>(
    `SELECT library_folder_id FROM movies WHERE id = ?
     UNION ALL SELECT library_folder_id FROM series WHERE id = ?`
  );
  const selectEpisodeFolder = db.prepare<[string], FolderRow>(
    `SELECT series.library_folder_id FROM episodes
       JOIN series ON series.id = episodes.series_id WHERE episodes.id = ?`
  );
  const selectEpisodeSeries = db.prepare<[string], { series_id: string }>(
    'SELECT series_id FROM episodes WHERE id = ?'
  );
  const selectMovieWatch = db.prepare<[string], WatchRow>(
    'SELECT watched, resume_position_seconds FROM movies WHERE id = ?'
  );
  const selectEpisodeWatch = db.prepare<[string], WatchRow>(
    'SELECT watched, resume_position_seconds FROM episodes WHERE id = ?'
  );

  const statusOf = (row: WatchRow | undefined): WatchStatus | null =>
    row ? deriveStatus(row.watched !== 0, row.resume_position_seconds) : null;

  const touch = (
    folderIds: ReadonlyArray<string | null>,
    titleIds: readonly string[] = []
  ): void => {
    const touched = [
      ...new Set(folderIds.filter((id): id is string => id !== null)),
    ];
    if (touched.length === 0) {
      return;
    }
    const titles = [...new Set(titleIds)];
    for (const listener of [...listeners]) {
      listener(touched, titles);
    }
  };
  const folderOfTitle = (id: string): string | null =>
    selectTitleFolder.get(id, id)?.library_folder_id ?? null;
  const folderOfEpisode = (id: string): string | null =>
    selectEpisodeFolder.get(id)?.library_folder_id ?? null;
  const seriesOfEpisode = (id: string): string[] => {
    const row = selectEpisodeSeries.get(id);
    return row ? [row.series_id] : [];
  };
  /** Each watched kind's Status and folder reads. */
  const watched: Record<
    WatchedKind,
    {
      statusOf: (id: string) => WatchStatus | null;
      folderOf: (id: string) => string | null;
      titlesOf: (id: string) => string[];
    }
  > = {
    movie: {
      statusOf: (id) => statusOf(selectMovieWatch.get(id)),
      folderOf: folderOfTitle,
      titlesOf: (id) => [id],
    },
    episode: {
      statusOf: (id) => statusOf(selectEpisodeWatch.get(id)),
      folderOf: folderOfEpisode,
      titlesOf: seriesOfEpisode,
    },
  };

  return {
    onChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    touch,
    folderOfTitle,
    onTitle:
      (write) =>
      (id, ...rest) => {
        const result = write(id, ...rest);
        touch([folderOfTitle(id)], [id]);
        return result;
      },
    beforeTitle:
      (write) =>
      (id, ...rest) => {
        const folder = folderOfTitle(id);
        const result = write(id, ...rest);
        touch([folder], [id]);
        return result;
      },
    onEpisode:
      (write) =>
      (id, ...rest) => {
        const result = write(id, ...rest);
        touch([folderOfEpisode(id)], seriesOfEpisode(id));
        return result;
      },
    onCrossing: (kind, write) => (id, seconds) => {
      const { statusOf: statusNow, folderOf, titlesOf } = watched[kind];
      const before = statusNow(id);
      write(id, seconds);
      if (statusNow(id) !== before) {
        touch([folderOf(id)], titlesOf(id));
      }
    },
    onCreated:
      (write) =>
      (...args) => {
        const created = write(...args);
        touch([folderOfTitle(created.id)], [created.id]);
        return created;
      },
  };
}
