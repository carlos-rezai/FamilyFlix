import type { LibraryStorage } from '../../library';
import type { Media } from '../createMedia/createMedia';
import { libraryTree } from '../libraryTree/libraryTree';
import type { LibraryTree, TitlePick } from '@/types';

/**
 * The bulk **Clear details**: every title of a **Pick** cleared as the single
 * route did it, **row first, then bytes, best-effort**. Each row's clear
 * commits, then each Stored path it let go is removed from managed storage,
 * `removeFile` swallowing its own failure. A film's id is read under
 * `movieIds` only, a show's under `seriesIds` only; an id that kind does not
 * hold clears nothing. Answers the **Library tree** as it now stands.
 */
export async function clearPickedDetails(
  storage: LibraryStorage,
  media: Media,
  mediaPath: string,
  pick: TitlePick
): Promise<LibraryTree> {
  const letGo = [
    ...pick.movieIds.map((id) => storage.clearMovieDetails(id)),
    ...pick.seriesIds.map((id) => storage.clearSeriesDetails(id)),
  ];
  for (const path of letGo.flatMap((paths) => paths ?? [])) {
    media.removeFile(path);
  }
  return libraryTree(storage, mediaPath);
}
