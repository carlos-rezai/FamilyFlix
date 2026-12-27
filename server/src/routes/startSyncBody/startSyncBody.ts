import type { StartSync } from '@/types';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';

/**
 * The body of a start → what the run reads: the folders, or the spreadsheet at
 * a path, trimmed. Whether that file is there and can be read is the domain's
 * to say.
 */
export function startSyncBody(body: unknown): BodyRead<StartSync> {
  const { source, sheetPath } = (
    typeof body === 'object' && body !== null ? body : {}
  ) as { source?: unknown; sheetPath?: unknown };
  if (source === 'folders') {
    return { ok: true, value: { source } };
  }
  if (source !== 'sheet') {
    return { ok: false, error: 'Nothing to sync from was given.' };
  }
  const path = typeof sheetPath === 'string' ? sheetPath.trim() : '';
  return path === ''
    ? { ok: false, error: 'Choose a spreadsheet first.' }
    : { ok: true, value: { source, sheetPath: path } };
}
