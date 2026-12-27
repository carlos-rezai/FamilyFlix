import type { StoredLibraryFolder } from '../../library';
import { listedFolderOf } from '../listedFolderOf/listedFolderOf';
import { spellLinkedVideo } from '../../playback/linkedVideoPath/linkedVideoPath';
import type { StoredVideo } from '@/types';

/**
 * A video lying in `folder` → the **Linked video** it records, relative to
 * that folder with forward slashes.
 */
export const linkedIn = (
  folder: StoredLibraryFolder,
  path: string
): StoredVideo => ({
  videoPath: spellLinkedVideo(folder.path, path),
  videoFolderId: folder.id,
});

/**
 * The **Placed video** rule: a found video under a listed **Library folder** →
 * the **Linked video** it records there; `null` for a path under none.
 */
export function placeFoundVideo(
  folders: StoredLibraryFolder[],
  path: string
): StoredVideo | null {
  const listed = listedFolderOf(folders, path);
  return listed === null ? null : linkedIn(listed, path);
}
