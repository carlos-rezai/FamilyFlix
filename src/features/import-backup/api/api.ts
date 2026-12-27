import {
  BACKUP_FIELDS,
  type BackupField,
  type BackupResult,
  type BackupSummary,
  type StartBackup,
} from '@/types';

/**
 * Whether a refusing start's body is `{ error, field }` with a field from
 * `fields` — `400 { error, field }`, the shape
 * `POST /api/backup` answers. A body naming no field, or one the screen
 * does not have, is not a refusal the caller can draw.
 */
function isFieldRefusal<F extends string>(
  body: unknown,
  fields: readonly F[]
): body is { error: string; field: F } {
  if (typeof body !== 'object' || body === null) {
    return false;
  }
  const { error, field } = body as { error?: unknown; field?: unknown };
  return typeof error === 'string' && fields.includes(field as F);
}

const BACKUP_ENDPOINT = '/api/backup';

/**
 * The **Backup summary** — the counts the **Backup dialog** shows beside the
 * **Backup name**, the default destination _Save to_ starts at, and the name
 * itself, read on open. Any status but a `200` rejects, and so does a request
 * that could not be made; the hook answers both with no count, never with a
 * blocked backup.
 */
export async function fetchBackupSummary(): Promise<BackupSummary> {
  const response = await fetch(BACKUP_ENDPOINT);

  if (!response.ok) {
    throw new Error(`GET ${BACKUP_ENDPOINT} failed: ${response.status}`);
  }

  return (await response.json()) as BackupSummary;
}

/**
 * What a backup came to: the folder the server wrote, or its one sentence
 * and the field it is about.
 */
export type StartBackupOutcome =
  | { kind: 'written'; result: BackupResult }
  | { kind: 'refused'; field: BackupField; sentence: string };

/**
 * Write the **Backup** into a folder: `POST /api/backup` with a
 * {@link StartBackup}. A `201`'s **BackupResult** is `written`, a `400` that
 * names a field is `refused` with its field and sentence, and any other status, a `400` naming no field among them, or a
 * request that could not be made, rejects.
 */
export async function startBackup(
  request: StartBackup
): Promise<StartBackupOutcome> {
  const response = await fetch(BACKUP_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });

  if (response.status === 400) {
    const body: unknown = await response.json().catch(() => null);
    if (isFieldRefusal(body, BACKUP_FIELDS)) {
      return { kind: 'refused', field: body.field, sentence: body.error };
    }
  }
  if (!response.ok) {
    throw new Error(`POST ${BACKUP_ENDPOINT} failed: ${response.status}`);
  }

  return { kind: 'written', result: (await response.json()) as BackupResult };
}
