import type { PlaylistCursor } from '@/types';
import { bodyValue } from '../bodyValue/bodyValue';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';
import { isId } from '../isId/isId';

const SHAPE_SENTENCE =
  'Body must be { value: { itemKey: string, episodeId: string | null } | null }';

/**
 * A **Playlist cursor** off the wire, its known fields only, or `null` for
 * none; anything else is refused by the caller's own `shapeSentence`. Whether
 * it is in the **Playlist queue** isn't asked: one that isn't reads as not
 * started.
 */
export function readPlaylistCursor(
  value: unknown,
  shapeSentence: string
): BodyRead<PlaylistCursor | null> {
  if (value === null) {
    return { ok: true, value: null };
  }
  if (typeof value !== 'object') {
    return { ok: false, error: shapeSentence };
  }
  const { itemKey, episodeId } = value as Record<string, unknown>;
  return isId(itemKey) && (episodeId === null || isId(episodeId))
    ? { ok: true, value: { itemKey, episodeId } }
    : { ok: false, error: shapeSentence };
}

/** `POST /api/playlists/:id/cursor`'s body → the cursor, `null` to clear it. */
export function playlistCursorBody(
  body: unknown
): BodyRead<PlaylistCursor | null> {
  return readPlaylistCursor(bodyValue(body), SHAPE_SENTENCE);
}
