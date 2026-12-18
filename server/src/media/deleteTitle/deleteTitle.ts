import type { LibraryStorage } from '../../library';
import { titleVideos } from '../../library/leftOut/titleVideos/titleVideos';
import type { Media } from '../createMedia/createMedia';

/**
 * One title's **Delete**, for both single `DELETE` routes and the bulk
 * `deletePickedTitles`. Its **Left-out videos** are recorded first, so a scan
 * won't add it again; then **row first, then bytes, best-effort**: the row
 * goes (the cascade taking its episodes, genre tags and subtitles), then its
 * **Media folder**, `removeTitleFolder` swallowing its own failure, so a video
 * the stream route still has open leaves a **Stranded folder**, never a ghost
 * row. Every **Original** stays where it lies, so a title whose Library folder
 * can't be reached is deleted all the same.
 *
 * Answers whether `kind` held `id`: a film's id is read as a film only, a
 * show's as a show only, and one the kind does not hold deletes nothing.
 */
export function deleteTitle(
  storage: LibraryStorage,
  media: Media,
  kind: 'movie' | 'series',
  id: string
): boolean {
  const held = kind === 'movie' ? storage.getMovie(id) : storage.getSeries(id);
  if (held === null) {
    return false;
  }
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
  return true;
}
