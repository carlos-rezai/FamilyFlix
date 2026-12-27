import {
  EXPORT_FIELDS,
  type ExportField,
  type ExportResult,
  type ExportSummary,
  type StartExport,
} from '@/types';

/**
 * Whether a refusing start's body is `{ error, field }` with a field from
 * `fields` — `400 { error, field }`, the shape
 * `POST /api/export` answers. A body naming no field, or one the screen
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

const EXPORT_ENDPOINT = '/api/export';

/**
 * The **Export summary** — the counts the **Export dialog** shows beside the
 * **Export name**, the default destination _Save to_ starts at, and the name
 * itself, read on open. Any status but a `200` rejects, and so does a request
 * that could not be made; the hook answers both with no count, never with a
 * blocked export.
 */
export async function fetchExportSummary(): Promise<ExportSummary> {
  const response = await fetch(EXPORT_ENDPOINT);

  if (!response.ok) {
    throw new Error(`GET ${EXPORT_ENDPOINT} failed: ${response.status}`);
  }

  return (await response.json()) as ExportSummary;
}

/**
 * What an export came to: the folder the server wrote, or its one sentence
 * and the field it is about.
 */
export type StartExportOutcome =
  | { kind: 'written'; result: ExportResult }
  | { kind: 'refused'; field: ExportField; sentence: string };

/**
 * Write the **Export** into a folder: `POST /api/export` with a
 * {@link StartExport}. A `201`'s **ExportResult** is `written`, a `400` that
 * names a field is `refused` with its field and sentence, and any other status, a `400` naming no field among them, or a
 * request that could not be made, rejects.
 */
export async function startExport(
  request: StartExport
): Promise<StartExportOutcome> {
  const response = await fetch(EXPORT_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });

  if (response.status === 400) {
    const body: unknown = await response.json().catch(() => null);
    if (isFieldRefusal(body, EXPORT_FIELDS)) {
      return { kind: 'refused', field: body.field, sentence: body.error };
    }
  }
  if (!response.ok) {
    throw new Error(`POST ${EXPORT_ENDPOINT} failed: ${response.status}`);
  }

  return { kind: 'written', result: (await response.json()) as ExportResult };
}
