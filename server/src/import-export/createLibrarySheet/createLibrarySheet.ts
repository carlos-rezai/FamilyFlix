import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { Movie, SeriesDetail } from '@/types';
import type { LibraryStorage } from '../../library';
import {
  LIBRARY_SHEET_STEM,
  META_FOLDER,
  OLD_META_FOLDER,
} from '../../media/folderLayout/folderLayout';
import {
  pathSegments,
  titleFolderName,
} from '../../media/folderKeyOf/folderKeyOf';
import { readableFolder } from '../../media/readableFolder/readableFolder';
import {
  readTitleFolder,
  type TitleFolderScan,
} from '../../media/readTitleFolder/readTitleFolder';
import { exportRows } from '../exportRows/exportRows';
import { layoutCells } from '../layoutCells/layoutCells';
import { readSheet } from '../readSheet/readSheet';
import { sheetDialect } from '../sheetDialect/sheetDialect';
import { sheetHashOf } from '../sheetHashOf/sheetHashOf';
import { sourceFoldersOf } from '../sourceFoldersOf/sourceFoldersOf';
import { writeSheet } from '../writeSheet/writeSheet';

/** The **Library sheet**'s filename inside its **Meta folder**. */
const SHEET_FILENAME = `${LIBRARY_SHEET_STEM}.csv`;

/** The **Library sheet**'s path inside its Library folder. */
export const LIBRARY_SHEET = `${META_FOLDER}/${SHEET_FILENAME}`;

/** How long after the last touch a folder's sheet is rewritten. */
export const LIBRARY_SHEET_DELAY_MS = 3000;

/**
 * What one Library folder's sheet is written from: the titles recorded
 * against it with a **Source folder**, and each one's Source folder by its id.
 */
interface FolderContent {
  movies: Movie[];
  series: SeriesDetail[];
  sourceFolders: Map<string, string>;
}

/** What the **Library sheet writer** reads the library through. */
export interface LibrarySheetDeps {
  storage: Pick<
    LibraryStorage,
    | 'libraryFolders'
    | 'libraryTitles'
    | 'getMovie'
    | 'getSeriesDetail'
    | 'sheetHash'
    | 'setSheetHash'
  >;
}

/** The **Library sheet writer**. */
export interface LibrarySheet {
  /** Note the Library folders a write touched; their sheets follow later. */
  touch(folderIds: readonly string[]): void;
  /** Write every pending sheet now, settling once they are written. */
  flush(): Promise<void>;
  /** Write nothing to a folder while a run's review holds its sheet values. */
  hold(folderId: string): void;
  /** Stop holding a folder and rewrite its sheet from the library. */
  release(folderId: string): void;
}

/** The bytes of the file at `path`, or `null` when there is none to read. */
async function bytesAt(path: string): Promise<Buffer | null> {
  try {
    return await readFile(path);
  } catch {
    return null;
  }
}

/**
 * The **Meta move**: the folder under `root` a sheet is written in. An **Old
 * Meta folder** with no `_meta` beside it is renamed whole to the **Meta
 * folder**; a refused rename (the sheet open in Excel) writes in the Old Meta
 * folder this time, the move tried again at the next write. Otherwise the
 * Meta folder; nothing is deleted or merged.
 */
async function settledMetaFolder(root: string): Promise<string> {
  const meta = join(root, META_FOLDER);
  const oldMeta = join(root, OLD_META_FOLDER);
  if (
    (await readableFolder(oldMeta)) === 'readable' &&
    (await readableFolder(meta)) === 'missing'
  ) {
    try {
      await rename(oldMeta, meta);
    } catch {
      return oldMeta;
    }
  }
  return meta;
}

/** Whether the **Sheet reader** takes `bytes` as the Library sheet. */
async function sheetReads(bytes: Buffer): Promise<boolean> {
  try {
    await readSheet(bytes, LIBRARY_SHEET);
    return true;
  } catch {
    return false;
  }
}

/**
 * The **Layout read** of each recorded **Title folder** under `root`, read
 * where its **Source folder** says it lies and keyed by its **Folder key**
 * (`titleFolderName`); a folder that cannot be read has none, so its path
 * cells are blank.
 */
async function readTitleFolders(
  root: string,
  sourceFolders: Iterable<string>
): Promise<Map<string, TitleFolderScan>> {
  const reads = new Map<string, TitleFolderScan>();
  for (const source of new Set(sourceFolders)) {
    try {
      reads.set(
        titleFolderName(source),
        await readTitleFolder(join(root, ...pathSegments(source)))
      );
    } catch {
      // An unreadable Title folder keeps every cell but its paths.
    }
  }
  return reads;
}

/**
 * The **Library sheet writer**: touches debounced by
 * {@link LIBRARY_SHEET_DELAY_MS} after the last, then each touched folder's
 * {@link LIBRARY_SHEET} rewritten from the library under the **Sheet
 * columns** (`exportRows`, each title's **Folder key** its **Title folder**'s
 * own name by `sourceFoldersOf`, the Export's rule too since log 61, its
 * **Path cells** from each Title folder's **Layout read**, `layoutCells`),
 * through a temporary file beside it and a rename, behind its BOM, in the
 * folder the **Meta move** settles (`settledMetaFolder`); a sheet whose bytes
 * already match is left alone. Either way the sheet's hash is then recorded on
 * its folder (`setSheetHash`). A **Foreign sheet**, one on disk whose hash is
 * not the one stored, is left alone until a run reads it, the Meta move still
 * made; with none stored it is written over. A sheet on disk keeps its
 * **Sheet dialect**'s separator (a `;` sheet is rewritten `;`, with decimal commas), always
 * rewritten UTF-8; a brand-new sheet is `,`. Every row is as wide as its
 * header, so a sheet written short before is rewritten once at its next touch
 * and then stays still. A library scanned back from its sheet writes that sheet
 * again byte for byte: the **Round trip**. A folder no longer listed (a
 * **Factory reset**'s), a **New folder** or an **Unreachable** one is skipped,
 * as is a sheet on disk the **Sheet reader** refuses, left until it reads or is
 * removed; a later touch that finds it scanned and reachable writes it. The one
 * replacer inside a Library folder, and only of that one file, and the one
 * mover, only of the Old Meta folder.
 */
export function createLibrarySheet({
  storage,
}: LibrarySheetDeps): LibrarySheet {
  const pending = new Set<string>();
  const held = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: Promise<void> = Promise.resolve();

  /** The titles recorded against a folder, as its sheet is written. */
  function contentOf(folderId: string): FolderContent {
    const titles = storage.libraryTitles();
    const sourceFolders = sourceFoldersOf(titles, folderId);
    return {
      sourceFolders,
      movies: titles.movies
        .filter((movie) => sourceFolders.has(movie.id))
        .flatMap((movie) => storage.getMovie(movie.id) ?? []),
      series: titles.series
        .filter((series) => sourceFolders.has(series.id))
        .flatMap((series) => storage.getSeriesDetail(series.id) ?? []),
    };
  }

  async function writeOne(folderId: string): Promise<void> {
    const folder = storage
      .libraryFolders()
      .find((listed) => listed.id === folderId);
    if (
      !folder ||
      folder.scannedAt === null ||
      (await readableFolder(folder.path)) !== 'readable'
    ) {
      return;
    }
    const { movies, series, sourceFolders } = contentOf(folderId);
    const reads = await readTitleFolders(folder.path, sourceFolders.values());
    const { table } = exportRows(
      movies,
      series,
      layoutCells(reads),
      sourceFolders
    );
    const metaFolder = await settledMetaFolder(folder.path);
    const sheet = join(metaFolder, SHEET_FILENAME);
    const onDisk = await bytesAt(sheet);
    if (onDisk && !(await sheetReads(onDisk))) {
      return;
    }
    const separator = onDisk ? sheetDialect(onDisk).separator : ',';
    const bytes = await writeSheet(table, 'csv', separator);
    // Before the Foreign skip: an app killed between a write and its record
    // would otherwise call its own sheet Foreign.
    if (onDisk?.equals(bytes)) {
      storage.setSheetHash(folderId, sheetHashOf(bytes));
      return;
    }
    const known = storage.sheetHash(folderId);
    if (onDisk && known !== null && sheetHashOf(onDisk) !== known) {
      return;
    }
    const temporary = `${sheet}.tmp`;
    await mkdir(metaFolder, { recursive: true });
    try {
      await writeFile(temporary, bytes);
      await rename(temporary, sheet);
    } catch {
      // A sheet that cannot land now is written by the folder's next touch.
      await rm(temporary, { force: true });
      return;
    }
    storage.setSheetHash(folderId, sheetHashOf(bytes));
  }

  /** Take every pending folder and queue its write behind any in flight. */
  function writePending(): Promise<void> {
    const folderIds = [...pending].filter((folderId) => !held.has(folderId));
    for (const folderId of folderIds) {
      pending.delete(folderId);
    }
    writing = writing.then(async () => {
      for (const folderId of folderIds) {
        await writeOne(folderId).catch(() => undefined);
      }
    });
    return writing;
  }

  function touch(folderIds: readonly string[]): void {
    for (const folderId of folderIds) {
      pending.add(folderId);
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      void writePending();
    }, LIBRARY_SHEET_DELAY_MS);
  }

  return {
    touch,
    flush() {
      clearTimeout(timer);
      timer = undefined;
      return writePending();
    },
    hold(folderId) {
      held.add(folderId);
    },
    release(folderId) {
      held.delete(folderId);
      touch([folderId]);
    },
  };
}
