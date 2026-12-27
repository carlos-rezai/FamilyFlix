import { basename, isAbsolute } from 'node:path';

import { placeFoundVideo } from '../../import-backup/placeFoundVideo/placeFoundVideo';
import type { StoredLibraryFolder } from '../../library';
import { isVideoFilename } from '../../media/fileKinds/fileKinds';
import type { Playback } from '../../playback/createPlayback/createPlayback';
import type { StoredVideo } from '@/types';

/** What an edit asks of one video, by the path its body names. */
export type EditedVideo =
  | { kind: 'held' }
  | { kind: 'picked'; video: StoredVideo }
  | { kind: 'refused'; error: string };

/**
 * An edit's `videoPath`, read against the video `held` by the film or episode
 * (`null` for a new episode): its own path sent back, or its own file picked
 * again, keeps it; any other must be the absolute path of a video that is
 * there, inside a listed **Library folder**, and is taken as the **Linked
 * video** it is. The server's own check, whatever the form asked first.
 */
export function editedVideo(
  folders: StoredLibraryFolder[],
  playback: Pick<Playback, 'videoFile'>,
  held: StoredVideo | null,
  path: string
): EditedVideo {
  if (held !== null && path === held.videoPath) {
    return { kind: 'held' };
  }
  const video = isAbsolute(path) ? placeFoundVideo(folders, path) : null;
  if (video === null) {
    return { kind: 'refused', error: 'That video is not in a linked folder.' };
  }
  if (
    held?.videoFolderId === video.videoFolderId &&
    held?.videoPath === video.videoPath
  ) {
    return { kind: 'held' };
  }
  const name = JSON.stringify(basename(path));
  if (!isVideoFilename(path)) {
    return { kind: 'refused', error: `Not a video file: ${name}` };
  }
  return playback.videoFile(video).kind === 'file'
    ? { kind: 'picked', video }
    : { kind: 'refused', error: `The video ${name} cannot be read.` };
}
