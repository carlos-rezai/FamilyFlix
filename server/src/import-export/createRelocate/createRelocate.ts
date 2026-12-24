import type { LibraryStorage, StoredLibraryFolder } from '../../library';
import { folderOverlap } from '../../library/folders/folderOverlap/folderOverlap';
import { isMovedFolder } from '../../media/isMovedFolder/isMovedFolder';
import { readableFolder } from '../../media/readableFolder/readableFolder';

export interface RelocateDeps {
  storage: LibraryStorage;
  /** The **Managed media directory**, which no **Library folder** overlaps. */
  mediaPath: string;
  /** Where a folder listed at this path may be now: `drivePaths` in the app. */
  candidatePaths: (path: string) => string[];
}

export interface Relocate {
  /**
   * Look for every **Unreachable** folder's **Moved folder**, and **Relocate**
   * the folder when exactly one candidate is it. Calls at the same time share
   * one look. Never throws: what could not be read or written leaves the
   * folder as it was.
   */
  lookForMoved(): Promise<void>;
}

/** The look for a drive that came back under another letter. */
export function createRelocate({
  storage,
  mediaPath,
  candidatePaths,
}: RelocateDeps): Relocate {
  const overlaps = (path: string): boolean =>
    folderOverlap(path, [
      mediaPath,
      ...storage.libraryFolders().map((folder) => folder.path),
    ]) !== null;

  async function lookFor(folder: StoredLibraryFolder): Promise<void> {
    if ((await readableFolder(folder.path)) === 'readable') {
      return;
    }
    const linkedVideos = storage.linkedVideos(folder.id);
    const candidates = candidatePaths(folder.path).filter(
      (path) => !overlaps(path)
    );
    const proofs = await Promise.all(
      candidates.map((path) => isMovedFolder(path, linkedVideos))
    );
    const moved = candidates.filter((_, index) => proofs[index]);
    // Asked again: the proof waited on the disk, and an add may have landed.
    if (moved.length === 1 && !overlaps(moved[0])) {
      storage.relocateLibraryFolder(folder.id, moved[0]);
    }
  }

  async function look(): Promise<void> {
    for (const folder of storage.libraryFolders()) {
      // One folder's failure leaves that one as it was, and the rest looked for.
      await lookFor(folder).catch(() => undefined);
    }
  }

  let looking: Promise<void> | null = null;

  return {
    lookForMoved: () => {
      looking ??= look()
        .catch(() => undefined)
        .finally(() => {
          looking = null;
        });
      return looking;
    },
  };
}
