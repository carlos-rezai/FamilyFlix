import type { EnrichmentSummary } from '@/types';
import { spellWhen } from '@/utils/spellWhen/spellWhen';

/**
 * The line under _Sync metadata & posters_ — the prototype's `syncDesc`:
 * `Last synced {relative} · N of M titles have full details.`, or the second
 * half alone before any Sync has reached review.
 */
export function syncLine(summary: EnrichmentSummary, now: Date): string {
  const counts = `${summary.complete} of ${summary.total} titles have full details.`;
  if (summary.lastSyncedAt === null) return counts;
  return `Last synced ${spellWhen(new Date(summary.lastSyncedAt), now)} · ${counts}`;
}
