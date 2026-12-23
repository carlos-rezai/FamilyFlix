import type { NewPlaylist, PlaylistItemRef } from '@/types';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';

const SHAPE_SENTENCE =
  'Body must be { name: string, items: movies, series or seasons by id }';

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
 * `POST /api/playlists`' body → the name, trimmed and not blank, and the items
 * in order, each named once. Whether the library holds each title, and
 * whether the name is free, is the library's to say.
 */
export function playlistBody(body: unknown): BodyRead<NewPlaylist> {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, error: SHAPE_SENTENCE };
  }
  const { name, items } = body as { name?: unknown; items?: unknown };
  if (typeof name !== 'string' || !Array.isArray(items)) {
    return { ok: false, error: SHAPE_SENTENCE };
  }
  const trimmed = name.trim();
  if (trimmed === '') {
    return { ok: false, error: 'Give the playlist a name.' };
  }
  const read: PlaylistItemRef[] = [];
  const keys = new Set<string>();
  for (const value of items) {
    const item = readItem(value);
    if (item === null) {
      return { ok: false, error: SHAPE_SENTENCE };
    }
    const key = playlistItemKey(item);
    if (keys.has(key)) {
      return { ok: false, error: `Item named twice: ${key}` };
    }
    keys.add(key);
    read.push(item);
  }
  return { ok: true, value: { name: trimmed, items: read } };
}
