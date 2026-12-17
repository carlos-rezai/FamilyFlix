import {
  EXPORT_FORMATS,
  type ExportFormat,
  type StartExport,
  type TitlePick,
} from '@/types';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';

/**
 * `POST /api/export`'s body → a typed {@link StartExport}, or the sentence a
 * `400` says: an object, a known format, a destination and a name that are
 * strings, and the two _Include_ booleans — checked in that order, top to
 * bottom as the dialog draws them, so a body wrong in two ways earns the
 * first sentence. Whether the destination is absolute, there and writable,
 * and what a folder may be called, are `writeExport`'s to say. Nothing is
 * trimmed, and nothing beyond the five fields and an optional **Pick** is
 * carried.
 */
export function exportBody(body: unknown): BodyRead<StartExport> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, error: 'Body must be an object' };
  }
  const { format, destination, name, images, subtitles, pick } = body as Record<
    string,
    unknown
  >;
  if (!EXPORT_FORMATS.includes(format as ExportFormat)) {
    return { ok: false, error: 'Unknown export format' };
  }
  if (typeof destination !== 'string') {
    return { ok: false, error: 'Say where to save the export' };
  }
  if (typeof name !== 'string') {
    return { ok: false, error: 'Name the export folder' };
  }
  if (typeof images !== 'boolean' || typeof subtitles !== 'boolean') {
    return { ok: false, error: 'images and subtitles are booleans' };
  }
  const read = pick === undefined ? undefined : pickBody(pick);
  if (read !== undefined && !read.ok) {
    return read;
  }
  return {
    ok: true,
    value: {
      format: format as ExportFormat,
      destination,
      name,
      images,
      subtitles,
      ...(read === undefined ? {} : { pick: read.value }),
    },
  };
}

/**
 * An Export's **Pick** → its two id lists, or the sentence a `400` says: an
 * object of `movieIds` and `seriesIds`, each a list of non-empty ids,
 * together naming one title at least. Nothing beyond the two lists is
 * carried.
 */
function pickBody(pick: unknown): BodyRead<TitlePick> {
  const { movieIds, seriesIds } = (
    typeof pick === 'object' && pick !== null ? pick : {}
  ) as Record<string, unknown>;
  const ids = (list: unknown): list is string[] =>
    Array.isArray(list) &&
    list.every((id) => typeof id === 'string' && id.length > 0);
  if (!ids(movieIds) || !ids(seriesIds)) {
    return { ok: false, error: 'A pick names its movies and series' };
  }
  if (movieIds.length + seriesIds.length === 0) {
    return { ok: false, error: 'A pick names a title' };
  }
  return { ok: true, value: { movieIds, seriesIds } };
}
