import type { LibraryStorage, StoredLibraryFolder } from '../../library';
import { isMovedFolder } from '../../media/isMovedFolder/isMovedFolder';
import { readableFolder } from '../../media/readableFolder/readableFolder';
import { pathOverlap } from '../pathOverlap/pathOverlap';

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
   * the folder when exactly one candidate is it; with every folder reachable,
   * nothing is looked for. Calls at the same time share one look. Never throws:
   * what could not be read or written leaves the folder as it was. It may
   * re-point a folder, so read the folders after it.
   */
  lookForMoved(): Promise<void>;
}

/** The look for a drive that came back under another letter. */
export function createRelocate({
  storage,
  mediaPath,
  candidatePaths,
}: RelocateDeps): Relocate {
  async function lookFor(folder: StoredLibraryFolder): Promise<void> {
    const linkedVideoPaths = storage.linkedVideoPaths(folder.id);
    const candidates = candidatePaths(folder.path).filter(
      (path) => pathOverlap(storage, path, mediaPath) === null
    );
    const proofs = await Promise.all(
      candidates.map((path) => isMovedFolder(path, linkedVideoPaths))
    );
    const moved = candidates.filter((_, index) => proofs[index]);
    // Asked again: the proof waited on the disk, and an add may have landed.
    if (
      moved.length === 1 &&
      pathOverlap(storage, moved[0], mediaPath) === null
    ) {
      storage.relocateLibraryFolder(folder.id, moved[0]);
    }
  }

  async function look(): Promise<void> {
    const folders = storage.libraryFolders();
    const readings = await Promise.all(
      folders.map((folder) => readableFolder(folder.path))
    );
    const unreachable = folders.filter(
      (_, index) => readings[index] !== 'readable'
    );
    // In turn: one Relocate changes what the next folder's may overlap.
    for (const folder of unreachable) {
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
