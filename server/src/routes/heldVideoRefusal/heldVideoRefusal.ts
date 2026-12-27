import type { LibraryStorage } from '../../library';
import type { StoredVideo } from '@/types';

/**
 * The **Held video** rule's `409` sentence for a Resolve and an edit: given its
 * placed videos, _<Title> already plays this file._ naming the holder of the
 * first one a held title plays, film or series, or `null` when none is held.
 * One under no listed folder (`null`) is never held, nor is one the title being
 * edited, `own`, plays itself. Called before anything is written.
 */
export function heldVideoRefusal(
  storage: Pick<LibraryStorage, 'titleHolding' | 'getMovie' | 'getSeries'>,
  placed: readonly (StoredVideo | null)[],
  own?: string
): string | null {
  for (const video of placed) {
    if (video?.videoFolderId == null) {
      continue;
    }
    const held = storage.titleHolding(video.videoFolderId, video.videoPath);
    if (held === null || held.id === own) {
      continue;
    }
    const holder =
      held.kind === 'movie'
        ? storage.getMovie(held.id)
        : storage.getSeries(held.id);
    return `${holder?.title ?? 'A title'} already plays this file.`;
  }
  return null;
}
