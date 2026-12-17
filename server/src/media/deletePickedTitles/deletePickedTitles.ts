import type { LibraryStorage } from '../../library';
import { titleVideos } from '../../library/leftOut/titleVideos/titleVideos';
import type { Media } from '../createMedia/createMedia';
import { libraryTree } from '../libraryTree/libraryTree';
import type { LibraryTree, TitlePick } from '@/types';

/**
 * The bulk **Delete**: every title of a **Pick** deleted as the single
 * `DELETE` route does it. Its **Left-out videos** are recorded, so a scan
 * won't add it again; then **row first, then bytes, best-effort**: the row
 * goes, then its **Media folder**, `removeTitleFolder` swallowing its own
 * failure. Every **Original** stays where it lies, so a title whose Library
 * folder can't be reached is deleted all the same. A film's id is read under
 * `movieIds` only, a show's under `seriesIds` only; an id that kind does not
 * hold deletes nothing. Answers the **Library tree** as it now stands.
 */
export async function deletePickedTitles(
  storage: LibraryStorage,
  media: Media,
  mediaPath: string,
  pick: TitlePick
): Promise<LibraryTree> {
  const titles = [
    ...pick.movieIds
      .filter((id) => storage.getMovie(id) !== null)
      .map((id) => ({ kind: 'movie' as const, id })),
    ...pick.seriesIds
      .filter((id) => storage.getSeries(id) !== null)
      .map((id) => ({ kind: 'series' as const, id })),
  ];
  for (const { kind, id } of titles) {
    storage.leaveOut(titleVideos(storage, kind, id));
    const folder = storage.mediaFolderOf(kind, id);
    if (kind === 'movie') {
      storage.deleteMovie(id);
    } else {
      storage.deleteSeries(id);
    }
    if (folder !== null) {
      media.removeTitleFolder(folder);
    }
  }
  return libraryTree(storage, mediaPath);
}
