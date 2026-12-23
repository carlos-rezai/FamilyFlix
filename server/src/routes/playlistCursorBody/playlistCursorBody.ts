import type { PlaylistCursor } from '@/types';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';

const SHAPE_SENTENCE =
  'Body must be { value: { itemKey: string, episodeId: string | null } | null }';

const isKey = (value: unknown): value is string =>
  typeof value === 'string' && value !== '';

/**
 * `POST /api/playlists/:id/cursor`'s body → the **Playlist cursor**, its known
 * fields only, or `null` to clear it. Whether it is in the **Playlist queue**
 * isn't asked: one that isn't reads as not started.
 */
export function playlistCursorBody(
  body: unknown
): BodyRead<PlaylistCursor | null> {
  const value =
    typeof body === 'object' && body !== null
      ? (body as { value?: unknown }).value
      : undefined;
  if (value === null) {
    return { ok: true, value: null };
  }
  if (typeof value !== 'object') {
    return { ok: false, error: SHAPE_SENTENCE };
  }
  const { itemKey, episodeId } = value as Record<string, unknown>;
  return isKey(itemKey) && (episodeId === null || isKey(episodeId))
    ? { ok: true, value: { itemKey, episodeId } }
    : { ok: false, error: SHAPE_SENTENCE };
}
