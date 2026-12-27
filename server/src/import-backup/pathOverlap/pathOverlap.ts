import type { LibraryStorage } from '../../library';
import {
  folderOverlap,
  type FolderClash,
} from '../../library/folders/folderOverlap/folderOverlap';

/** What keeps a path off the **Library folders**. */
export type PathOverlap =
  | { kind: 'clash'; clash: FolderClash }
  | { kind: 'refused'; refusal: 'media' };

/**
 * The overlap that keeps a path off the **Library folders** as they are now,
 * `null` for none: a listed folder's clash, asked first, or the
 * **Managed media directory**'s refusal. A typed path and a **Relocate** both
 * ask it.
 */
export function pathOverlap(
  storage: Pick<LibraryStorage, 'libraryFolders'>,
  path: string,
  mediaPath: string
): PathOverlap | null {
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
