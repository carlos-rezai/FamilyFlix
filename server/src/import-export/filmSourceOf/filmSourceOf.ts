import { relative, sep } from 'node:path';

import type { StoredLibraryFolder } from '../../library';
import { sourceFolderOf } from '../sourceFolderOf/sourceFolderOf';

/** Where a found film lies, as `setSourceFolder` records it. */
export interface FilmSource {
  folderId: string;
  /** The film's **Title folder**, its **Folder key**. */
  sourceFolder: string;
  /** A film's **Source file**, never set. */
  sourceFile: null;
}

/**
 * A video's **Source file**: its path relative to its **Source folder**
 * `dir`, with forward slashes whatever the platform spells, the one spelling
 * the scan and the **Series Resolve** both record.
 */
export const sourceFileOf = (dir: string, video: string): string =>
  relative(dir, video).split(sep).join('/');

/**
 * A film's **Source folder** under its listed **Library folder** `folder`, as
 * the importer records it: its **Title folder** relative to it, and no
 * **Source file**.
 */
export const filmSourceOf = (
  folder: StoredLibraryFolder,
  scan: { dir: string }
): FilmSource => ({
  folderId: folder.id,
  sourceFolder: sourceFolderOf(folder.path, scan.dir),
  sourceFile: null,
});
