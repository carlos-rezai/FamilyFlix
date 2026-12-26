import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchEnrichmentSummary } from '@/api/fetchEnrichmentSummary/fetchEnrichmentSummary';
import { onTmdbKeySaved } from '@/api/tmdbKeySaved/tmdbKeySaved';
import type { EnrichmentSummary } from '@/types';

export interface EnrichmentSummaryState {
  /**
   * The `EnrichmentSummary`: `null` until the read lands, the payload after,
   * and `null` still if it never does.
   */
  summary: EnrichmentSummary | null;
  /** Read the summary again — the offline banner's _Retry_. */
  retry: () => void;
}

/**
 * The `EnrichmentSummary` off `GET /api/enrichment`, read on mount — the
 * Enrichment setup and the Settings hub's _Sync metadata & posters_ row both
 * draw from it, so it sits on the global rung. A refused read is a summary
 * that never arrived; one that lands after the screen has gone redraws
 * nothing. A key stored meanwhile reads it again, so no card goes on saying
 * there is none. A retry keeps what is drawn until the fresh read lands. With
 * `since`, the read asks for the titles added at or after it too.
 */
export function useEnrichmentSummary(since?: string): EnrichmentSummaryState {
  const [summary, setSummary] = useState<EnrichmentSummary | null>(null);
  const mounted = useRef(true);
  // The reads sent, and the one drawn: an older one landing late is dropped.
  const sent = useRef(0);
  const drawn = useRef(0);

  const read = useCallback(() => {
    sent.current += 1;
    const mine = sent.current;
    fetchEnrichmentSummary(since).then(
      (landed) => {
        if (mounted.current && mine > drawn.current) {
          drawn.current = mine;
          setSummary(landed);
        }
      },
      () => undefined
    );
  }, [since]);

  useEffect(() => {
    mounted.current = true;
    read();
    const stopHearing = onTmdbKeySaved(read);
    return () => {
      stopHearing();
      mounted.current = false;
    };
  }, [read]);

  return { summary, retry: read };
}
