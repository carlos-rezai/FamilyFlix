import type { LibraryStorage } from '../../library';
import type { Media } from '../createMedia/createMedia';
import { deleteTitle } from '../deleteTitle/deleteTitle';
import { libraryTree } from '../libraryTree/libraryTree';
import type { LibraryTree, TitlePick } from '@/types';

/**
 * The bulk **Delete**: every title of a **Pick** deleted by `deleteTitle`, as
 * the single `DELETE` routes delete one (its **Left-out videos** recorded,
 * then **row first, then bytes, best-effort**, every **Original** left where
 * it lies). A film's id is read under `movieIds` only, a show's under
 * `seriesIds` only; an id that kind does not hold deletes nothing. Answers
 * the **Library tree** as it now stands.
 */
export async function deletePickedTitles(
  storage: LibraryStorage,
  media: Media,
  mediaPath: string,
  pick: TitlePick
): Promise<LibraryTree> {
  for (const id of pick.movieIds) {
    deleteTitle(storage, media, 'movie', id);
  }
  for (const id of pick.seriesIds) {
    deleteTitle(storage, media, 'series', id);
  }
  return libraryTree(storage, mediaPath);
}
