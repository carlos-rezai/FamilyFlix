import { BACKUP_FORMATS, type BackupFormat, type StartBackup } from '@/types';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';
import { pickBody } from '../pickBody/pickBody';

/**
 * `POST /api/backup`'s body → a typed {@link StartBackup}, or the sentence a
 * `400` says: an object, a known format, a destination and a name that are
 * strings, and the two _Include_ booleans — checked in that order, top to
 * bottom as the dialog draws them, so a body wrong in two ways earns the
 * first sentence. Whether the destination is absolute, there and writable,
 * and what a folder may be called, are `writeBackup`'s to say. Nothing is
 * trimmed, and nothing beyond the five fields and an optional **Pick** is
 * carried.
 */
export function backupBody(body: unknown): BodyRead<StartBackup> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, error: 'Body must be an object' };
  }
  const { format, destination, name, images, subtitles, pick } = body as Record<
    string,
    unknown
  >;
  if (!BACKUP_FORMATS.includes(format as BackupFormat)) {
    return { ok: false, error: 'Unknown backup format' };
  }
  if (typeof destination !== 'string') {
    return { ok: false, error: 'Say where to save the backup' };
  }
  if (typeof name !== 'string') {
    return { ok: false, error: 'Name the backup folder' };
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
      format: format as BackupFormat,
      destination,
      name,
      images,
      subtitles,
      ...(read === undefined ? {} : { pick: read.value }),
    },
  };
}
