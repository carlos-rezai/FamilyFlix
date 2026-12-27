import { posix } from 'node:path';

import type { LibraryStorage, TitleSource } from '../..';
import type { LeftOutVideo } from '../leftOut';
import type { Episode, StoredVideo } from '@/types';

type Reads = Pick<LibraryStorage, 'getMovie' | 'listEpisodes' | 'titleSource'>;

const forward = (path: string): string => path.replace(/\\/g, '/');

/**
 * A **Source folder**'s **Source file** as the **Left-out video** it records:
 * under the folder's Library folder, joined with forward slashes as a
 * **Linked video** is spelled. `holding`'s SQL spells the same rule for its
 * lookup.
 */
const sourceVideo = (
  { folderId, sourceFolder }: TitleSource,
  file: string
): LeftOutVideo => ({
  folderId,
  videoPath: posix.join(forward(sourceFolder), forward(file)),
});

/**
 * The **Left-out videos** an edit forgets: the **Linked videos** it has just
 * taken, spelled as their entries are.
 */
export const takenVideos = (taken: readonly StoredVideo[]): LeftOutVideo[] =>
  taken.flatMap(({ videoFolderId, videoPath }) =>
    videoFolderId === null ? [] : [{ folderId: videoFolderId, videoPath }]
  );

/**
 * The **Left-out videos** a keep-files Delete of one title records, or a film's
 * edit that replaces its video, read before its rows change: each **Linked video**, and for a copied video its
 * **Source folder**'s **Source file** where its Library folder is known (a
 * film's own Source file, else its video's name). `[]` for an id not held.
 */
export function titleVideos(
  storage: Reads,
  kind: 'movie' | 'series',
  id: string
): LeftOutVideo[] {
  const source = storage.titleSource(id);
  const fromSource = (file: string): LeftOutVideo | null =>
    source === null ? null : sourceVideo(source, file);

  if (kind === 'movie') {
    const movie = storage.getMovie(id);
    if (movie === null) {
      return [];
    }
    if (movie.videoFolderId !== null) {
      return [{ folderId: movie.videoFolderId, videoPath: movie.videoPath }];
    }
    const copied = fromSource(
      source?.sourceFile ?? posix.basename(forward(movie.videoPath))
    );
    return copied === null ? [] : [copied];
  }

  return episodeVideos(storage, id, storage.listEpisodes(id));
}

/**
 * The **Left-out videos** of some of one series' episodes, read before their
 * rows go, as {@link titleVideos} reads a whole series': each **Linked
 * video** as it lies, a copied one as its **Source folder**'s **Source
 * file** where that is known.
 */
export function episodeVideos(
  storage: Pick<LibraryStorage, 'titleSource'>,
  seriesId: string,
  episodes: readonly Episode[]
): LeftOutVideo[] {
  const source = storage.titleSource(seriesId);
  return episodes.flatMap((episode) => {
    if (episode.videoFolderId !== null) {
      return [
        { folderId: episode.videoFolderId, videoPath: episode.videoPath },
      ];
    }
    return source === null || episode.sourceFile === null
      ? []
      : [sourceVideo(source, episode.sourceFile)];
  });
}
