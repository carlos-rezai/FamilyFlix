import { randomUUID } from 'node:crypto';

import type { SqliteDatabase } from '../../db';

/**
 * A **Library folder** as the library holds it: its id, its path as typed,
 * how many movies and series are recorded against it, and when a run last
 * read it. Whether it can be reached is the disk's answer, not the
 * database's, so it is not here.
 */
export interface StoredLibraryFolder {
  id: string;
  path: string;
  titleCount: number;
  /** The ISO moment a run last read it; `null` for a **New folder**. */
  scannedAt: string | null;
}

/**
 * What a remove answers: `removed`; `not-found` for an id the list does not
 * hold; `in-use` for a folder a **Linked video** plays from, with how many
 * titles do — films, plus series with a linked episode there, each series
 * once — and nothing removed.
 */
export type FolderRemoval =
  | { kind: 'removed' }
  | { kind: 'not-found' }
  | { kind: 'in-use'; titles: number };

/**
 * The folders slice: the list, one folder's path, an add, a remove that keeps the titles, the
 * mark a run sets on the folders it read, the read and write of a folder's
 * sheet hash, a folder's **Linked videos**, and its **Relocate**.
 */
export interface FoldersRepository {
  libraryFolders(): StoredLibraryFolder[];
  libraryFolderPath(id: string): string | null;
  addLibraryFolder(path: string): StoredLibraryFolder;
  removeLibraryFolder(id: string): FolderRemoval;
  markScanned(ids: readonly string[], at: string): void;
  sheetHash(id: string): string | null;
  setSheetHash(id: string, hash: string): void;
  linkedVideoPaths(id: string): string[];
  relocateLibraryFolder(id: string, path: string): void;
}

export function createFolders(db: SqliteDatabase): FoldersRepository {
  // `rowid` breaks a tie between two folders added in the same millisecond.
  const selectFolders = db.prepare(`
    SELECT f.id, f.path, f.scanned_at AS scannedAt,
      (SELECT COUNT(*) FROM movies m WHERE m.library_folder_id = f.id)
      + (SELECT COUNT(*) FROM series s WHERE s.library_folder_id = f.id)
        AS titleCount
    FROM library_folders f
    ORDER BY f.added_at, f.rowid
  `);
  const selectPath = db
    .prepare('SELECT path FROM library_folders WHERE id = ?')
    .pluck();
  const insertFolder = db.prepare(
    'INSERT INTO library_folders (id, path, added_at) VALUES (?, ?, ?)'
  );
  const forgetMovies = db.prepare(
    'UPDATE movies SET library_folder_id = NULL, source_folder = NULL WHERE library_folder_id = ?'
  );
  const forgetSeries = db.prepare(
    'UPDATE series SET library_folder_id = NULL, source_folder = NULL WHERE library_folder_id = ?'
  );
  const deleteFolder = db.prepare('DELETE FROM library_folders WHERE id = ?');
  const stampFolder = db.prepare(
    'UPDATE library_folders SET scanned_at = ? WHERE id = ?'
  );
  const selectSheetHash = db
    .prepare('SELECT sheet_hash FROM library_folders WHERE id = ?')
    .pluck();
  const updateSheetHash = db.prepare(
    'UPDATE library_folders SET sheet_hash = ? WHERE id = ?'
  );
  const updatePath = db.prepare(
    'UPDATE library_folders SET path = ? WHERE id = ?'
  );
  // One file two episodes share is one Linked video.
  const selectLinkedVideoPaths = db
    .prepare(
      `SELECT video_path FROM movies WHERE video_folder_id = @id
       UNION SELECT video_path FROM episodes WHERE video_folder_id = @id
       ORDER BY video_path`
    )
    .pluck();
  // A series is one title however many of its episodes play from the folder.
  const selectLinked = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM movies WHERE video_folder_id = @id)
      + (SELECT COUNT(DISTINCT series_id) FROM episodes WHERE video_folder_id = @id)
        AS count
  `);

  function libraryFolders(): StoredLibraryFolder[] {
    return selectFolders.all() as StoredLibraryFolder[];
  }

  /** One read by id, counting nothing; `null` for an id the list does not hold. */
  function libraryFolderPath(id: string): string | null {
    return (selectPath.get(id) as string | undefined) ?? null;
  }

  /** Throws on a path already listed: the schema holds it unique. */
  function addLibraryFolder(path: string): StoredLibraryFolder {
    const id = randomUUID();
    insertFolder.run(id, path, new Date().toISOString());
    return { id, path, titleCount: 0, scannedAt: null };
  }

  // The count and the delete in one transaction, so nothing can link a video
  // into the folder between the two.
  const removeLibraryFolder = db.transaction((id: string): FolderRemoval => {
    const { count } = selectLinked.get({ id }) as { count: number };
    if (count > 0) {
      return { kind: 'in-use', titles: count };
    }
    forgetMovies.run(id);
    forgetSeries.run(id);
    return deleteFolder.run(id).changes > 0
      ? { kind: 'removed' }
      : { kind: 'not-found' };
  });

  /** Stamp exactly the folders named with `at`, in one transaction. */
  const markScanned = db.transaction((ids: readonly string[], at: string) => {
    for (const id of ids) {
      stampFolder.run(at, id);
    }
  });

  /** `null` with no hash stored, and for an id the list does not hold. */
  function sheetHash(id: string): string | null {
    return (selectSheetHash.get(id) as string | null | undefined) ?? null;
  }

  function setSheetHash(id: string, hash: string): void {
    updateSheetHash.run(hash, id);
  }

  function linkedVideoPaths(id: string): string[] {
    return selectLinkedVideoPaths.all({ id }) as string[];
  }

  /** Throws on a path already listed: the schema holds it unique. */
  function relocateLibraryFolder(id: string, path: string): void {
    updatePath.run(path, id);
  }

  return {
    libraryFolders,
    libraryFolderPath,
    addLibraryFolder,
    removeLibraryFolder,
    markScanned,
    sheetHash,
    setSheetHash,
    linkedVideoPaths,
    relocateLibraryFolder,
  };
}
