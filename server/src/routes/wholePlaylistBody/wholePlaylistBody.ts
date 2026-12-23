import type { Playlist } from '@/types';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';
import { playlistBody } from '../playlistBody/playlistBody';
import { readPlaylistCursor } from '../playlistCursorBody/playlistCursorBody';
import { isIsoStamp } from '../watchStatesBody/watchStatesBody';

const SHAPE_SENTENCE =
  'Body must be a whole playlist: { id, name, loop, items, cursor, lastPlayedAt, continueRemovedAt, createdAt }';

const isStampOrNull = (value: unknown): value is string | null =>
  value === null || isIsoStamp(value);

/**
 * `PUT /api/playlists/:id`'s body → a whole **Playlist**, its known fields
 * only, its name and items read as `playlistBody` reads them. Whether its id is
 * the route's is the route's to say; whether the library holds each title, and
 * whether the name is free, the library's.
 */
export function wholePlaylistBody(body: unknown): BodyRead<Playlist> {
  const named = playlistBody(body);
  if (!named.ok) {
    return named;
  }
  const { id, loop, cursor, lastPlayedAt, continueRemovedAt, createdAt } =
    body as Record<keyof Playlist, unknown>;
  const place = readPlaylistCursor(cursor, SHAPE_SENTENCE);
  if (!place.ok) {
    return place;
  }
  if (
    typeof id !== 'string' ||
    typeof loop !== 'boolean' ||
    !isStampOrNull(lastPlayedAt) ||
    !isStampOrNull(continueRemovedAt) ||
    !isIsoStamp(createdAt)
  ) {
    return { ok: false, error: SHAPE_SENTENCE };
  }
  return {
    ok: true,
    value: {
      ...named.value,
      id,
      loop,
      cursor: place.value,
      lastPlayedAt,
      continueRemovedAt,
      createdAt,
    },
  };
}
