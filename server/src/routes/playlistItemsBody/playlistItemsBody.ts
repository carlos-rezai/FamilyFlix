import type { PlaylistItemRef } from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';

const SHAPE_SENTENCE =
  'Body must be { items: movies, series or seasons by id }';

const isId = (value: unknown): value is string =>
  typeof value === 'string' && value !== '';

/** One **Playlist item** off the wire, its known fields only, or `null`. */
function readItem(value: unknown): PlaylistItemRef | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { kind, movieId, seriesId, season } = value as Record<string, unknown>;
  if (kind === 'movie') {
    return isId(movieId) ? { kind, movieId } : null;
  }
  if (!isId(seriesId)) {
    return null;
  }
  if (kind === 'series') {
    return { kind, seriesId };
  }
  // Season 0 is the specials.
  return kind === 'season' &&
    typeof season === 'number' &&
    Number.isSafeInteger(season) &&
    season >= 0
    ? { kind, seriesId, season }
    : null;
}

/**
 * A list of **Playlist items** off the wire, in order, each named once; one
 * that is not an item is refused by the caller's own `shapeSentence`. Whether
 * the library holds each title is the library's to say.
 */
export function readPlaylistItems(
  values: unknown[],
  shapeSentence: string
): BodyRead<PlaylistItemRef[]> {
  const read: PlaylistItemRef[] = [];
  const keys = new Set<string>();
  for (const value of values) {
    const item = readItem(value);
    if (item === null) {
      return { ok: false, error: shapeSentence };
    }
    const key = playlistItemKey(item);
    if (keys.has(key)) {
      return { ok: false, error: `Item named twice: ${key}` };
    }
    keys.add(key);
    read.push(item);
  }
  return { ok: true, value: read };
}

/** `PUT /api/playlists/:id/items`' body → the whole list. */
export function playlistItemsBody(body: unknown): BodyRead<PlaylistItemRef[]> {
  const items =
    typeof body === 'object' && body !== null
      ? (body as { items?: unknown }).items
      : undefined;
  return Array.isArray(items)
    ? readPlaylistItems(items, SHAPE_SENTENCE)
    : { ok: false, error: SHAPE_SENTENCE };
}
