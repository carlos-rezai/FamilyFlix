import type { EnrichmentSummary } from '@/types';

/** Where the **Enrichment** summary is read from. */
const SUMMARY_ENDPOINT = '/api/enrichment';

/**
 * Loads the `EnrichmentSummary` — the key, the server's view of the connection
 * and the **Library folders**. Rejects on any status that is not OK.
 *
 * On this rung because two features call it: the **Sync card** and
 * the Enrichment setup.
 */
export async function fetchEnrichmentSummary(): Promise<EnrichmentSummary> {
  const response = await fetch(SUMMARY_ENDPOINT);

  if (!response.ok) {
    throw new Error(`GET ${SUMMARY_ENDPOINT} failed: ${response.status}`);
  }

  return (await response.json()) as EnrichmentSummary;
}
