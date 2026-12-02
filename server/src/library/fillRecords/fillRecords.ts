import type { SqliteDatabase } from '../../db';

/** A file's **File stamp**: its size and `mtimeMs`, the fill's change test. */
export interface FileStamp {
  size: number;
  mtimeMs: number;
}

/**
 * A **Fill record**: the file the **Layout fill** wrote, by its path relative
 * to its Library folder (`/`-joined), the **Stored path** it was copied
 * from, that source's **File stamp** at the write and the written file's
 * right after it.
 */
export interface FillRecord {
  path: string;
  stored: string;
  source: FileStamp;
  written: FileStamp;
}

/**
 * The fill-record slice: what the Layout fill wrote into each Library
 * folder.
 */
export interface FillRecordsRepository {
  fillRecordsIn(folderId: string, paths: readonly string[]): FillRecord[];
  recordFills(folderId: string, records: readonly FillRecord[]): void;
}

interface FillRecordRow {
  path: string;
  stored_path: string;
  stored_size: number;
  stored_mtime_ms: number;
  size: number;
  mtime_ms: number;
}

export function createFillRecords(db: SqliteDatabase): FillRecordsRepository {
  const upsert = db.prepare(
    `INSERT INTO fill_records
       (library_folder_id, path, stored_path, stored_size, stored_mtime_ms,
        size, mtime_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (library_folder_id, path) DO UPDATE SET
       stored_path = excluded.stored_path,
       stored_size = excluded.stored_size,
       stored_mtime_ms = excluded.stored_mtime_ms,
       size = excluded.size,
       mtime_ms = excluded.mtime_ms`
  );
  const select = db.prepare(
    `SELECT path, stored_path, stored_size, stored_mtime_ms, size, mtime_ms
     FROM fill_records WHERE library_folder_id = ? AND path = ?`
  );
  const recordFills = db.transaction(
    (folderId: string, records: readonly FillRecord[]) => {
      for (const record of records) {
        upsert.run(
          folderId,
          record.path,
          record.stored,
          record.source.size,
          record.source.mtimeMs,
          record.written.size,
          record.written.mtimeMs
        );
      }
    }
  );

  return {
    fillRecordsIn(folderId, paths) {
      return paths.flatMap((path) => {
        const row = select.get(folderId, path) as FillRecordRow | undefined;
        return row === undefined
          ? []
          : [
              {
                path: row.path,
                stored: row.stored_path,
                source: { size: row.stored_size, mtimeMs: row.stored_mtime_ms },
                written: { size: row.size, mtimeMs: row.mtime_ms },
              },
            ];
      });
    },
    recordFills(folderId, records) {
      recordFills(folderId, records);
    },
  };
}
