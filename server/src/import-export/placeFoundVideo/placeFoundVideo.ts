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

/** Why a Link add is refused: a found video lies under no listed folder. */
export const LINK_REFUSAL =
  'Link needs a file inside one of your library folders.';

/** What {@link placeFoundVideos} came to. */
export type PlacedVideos =
  | { kind: 'placed'; placed: (StoredVideo | null)[] }
  | { kind: 'refused'; error: string };

/**
 * The **Placed video** rule over a list, as an add places its videos: each
 * found path placed by {@link placeFoundVideo}, an `undefined` one — a picked
 * row's bytes — as `null`. A found path under no listed folder refuses the
 * whole list with {@link LINK_REFUSAL}.
 */
export function placeFoundVideos(
  folders: StoredLibraryFolder[],
  paths: readonly (string | undefined)[]
): PlacedVideos {
  const placed = paths.map((path) =>
    path === undefined ? null : placeFoundVideo(folders, path)
  );
  const unlisted = paths.some(
    (path, index) => path !== undefined && placed[index] === null
  );
  return unlisted
    ? { kind: 'refused', error: LINK_REFUSAL }
    : { kind: 'placed', placed };
}
