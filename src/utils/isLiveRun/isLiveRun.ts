import type { EnrichmentPhase, ImportPhase } from '@/types';

/**
 * Whether a run, an import or a **Sync**, is still going: there is one, and it
 * has not reached its review.
 */
export function isLiveRun(
  run: { phase: ImportPhase | EnrichmentPhase } | null
): boolean {
  return run !== null && run.phase !== 'review';
}
