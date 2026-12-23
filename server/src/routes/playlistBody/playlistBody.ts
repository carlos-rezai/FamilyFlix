import type { NewPlaylist } from '@/types';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';
import { readPlaylistItems } from '../playlistItemsBody/playlistItemsBody';
import { readPlaylistName } from '../playlistNameBody/playlistNameBody';

const SHAPE_SENTENCE =
  'Body must be { name: string, items: movies, series or seasons by id }';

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
  if (!Array.isArray(items)) {
    return { ok: false, error: SHAPE_SENTENCE };
  }
  const named = readPlaylistName(name, SHAPE_SENTENCE);
  if (!named.ok) {
    return named;
  }
  const read = readPlaylistItems(items, SHAPE_SENTENCE);
  return read.ok
    ? { ok: true, value: { name: named.value, items: read.value } }
    : read;
}
