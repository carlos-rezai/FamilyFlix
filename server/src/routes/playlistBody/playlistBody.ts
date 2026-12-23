import type { NewPlaylist } from '@/types';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';
import { readPlaylistItems } from '../playlistItemsBody/playlistItemsBody';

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
  if (typeof name !== 'string' || !Array.isArray(items)) {
    return { ok: false, error: SHAPE_SENTENCE };
  }
  const trimmed = name.trim();
  if (trimmed === '') {
    return { ok: false, error: 'Give the playlist a name.' };
  }
  const read = readPlaylistItems(items, SHAPE_SENTENCE);
  return read.ok
    ? { ok: true, value: { name: trimmed, items: read.value } }
    : read;
}
