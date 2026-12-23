import type { BodyRead } from '../enrichmentBody/enrichmentBody';

const SHAPE_SENTENCE = 'Body must be { value: string }';

/**
 * A **Playlist**'s name off the wire, trimmed and not blank; anything but a
 * string is refused by the caller's own `shapeSentence`. Whether it is free is
 * the library's to say.
 */
export function readPlaylistName(
  value: unknown,
  shapeSentence: string
): BodyRead<string> {
  if (typeof value !== 'string') {
    return { ok: false, error: shapeSentence };
  }
  const name = value.trim();
  return name === ''
    ? { ok: false, error: 'Give the playlist a name.' }
    : { ok: true, value: name };
}

/** `POST /api/playlists/:id/name`'s body → the name. */
export function playlistNameBody(body: unknown): BodyRead<string> {
  const value =
    typeof body === 'object' && body !== null
      ? (body as { value?: unknown }).value
      : undefined;
  return readPlaylistName(value, SHAPE_SENTENCE);
}
