import type { LibraryStorage, StoredLibraryFolder } from '../../library';
import {
  folderOverlap,
  type FolderClash,
} from '../../library/folders/folderOverlap/folderOverlap';
import { isMovedFolder } from '../../media/isMovedFolder/isMovedFolder';
import { readableFolder } from '../../media/readableFolder/readableFolder';
import type { LibraryFolder } from '@/types';

/**
 * Why a typed path was not added: nothing typed, not absolute, no folder, or
 * a folder that overlaps the **Managed media directory**.
 */
export type FolderRefusal = 'empty' | 'relative' | 'missing' | 'media';

/** What {@link admitFolder} came to — the route words each kind its own way. */
export type FolderAdmission =
  | { kind: 'added'; folder: LibraryFolder }
  | { kind: 'relocated'; folder: LibraryFolder }
  | FolderTurnedAway;

/** The answers that add nothing. */
type FolderTurnedAway =
  | { kind: 'refused'; refusal: FolderRefusal }
  | { kind: 'clash'; clash: FolderClash };

/** The overlap that keeps a path off the list as it is now, `null` for none. */
function overlapOf(
  storage: LibraryStorage,
  path: string,
  mediaPath: string
): FolderTurnedAway | null {
  const clash = folderOverlap(
    path,
    storage.libraryFolders().map((folder) => folder.path)
  );
  if (clash !== null) {
    return { kind: 'clash', clash };
  }
  return folderOverlap(path, [mediaPath]) === null
    ? null
    : { kind: 'refused', refusal: 'media' };
}

/**
 * The first listed **Unreachable** folder that `path` proves to be the
 * **Moved folder** of, `null` for none.
 */
async function movedFrom(
  storage: LibraryStorage,
  path: string
): Promise<StoredLibraryFolder | null> {
  for (const folder of storage.libraryFolders()) {
    if (
      (await readableFolder(folder.path)) !== 'readable' &&
      (await isMovedFolder(path, storage.linkedVideos(folder.id)))
    ) {
      return folder;
    }
  }
  return null;
}

/**
 * Add a typed path to the **Library folders**, by the add's rules in order:
 * something typed, an absolute path, a readable directory, no overlap with a
 * folder already listed, and no overlap with the **Managed media directory**
 * (the **Media directory refusal**). Past them all, a path that proves to be
 * an **Unreachable** folder's **Moved folder** **Relocates** that one, its id
 * kept, and only another is added as new. Answers a value and never throws — two
 * adds racing past the overlap check meet the schema's unique path, and the
 * one that loses is answered as the `same` clash it is.
 *
 * The folder answered is `reachable`: it has just been read.
 */
export async function admitFolder(
  storage: LibraryStorage,
  path: string,
  mediaPath: string
): Promise<FolderAdmission> {
  if (path.trim() === '') {
    return { kind: 'refused', refusal: 'empty' };
  }
  const reading = await readableFolder(path);
  if (reading === 'relative') {
    return { kind: 'refused', refusal: 'relative' };
  }
  if (reading !== 'readable') {
    return { kind: 'refused', refusal: 'missing' };
  }
  const overlap = overlapOf(storage, path, mediaPath);
  if (overlap !== null) {
    return overlap;
  }
  const moved = await movedFrom(storage, path);
  // Asked again: the proof waited on the disk, and another add may have landed.
  const overlapNow = overlapOf(storage, path, mediaPath);
  if (overlapNow !== null) {
    return overlapNow;
  }
  try {
    if (moved !== null) {
      storage.relocateLibraryFolder(moved.id, path);
      return { kind: 'relocated', folder: { ...moved, path, reachable: true } };
    }
    const added = storage.addLibraryFolder(path);
    return { kind: 'added', folder: { ...added, reachable: true } };
  } catch {
    return { kind: 'clash', clash: { overlap: 'same', folder: path } };
  }
}
