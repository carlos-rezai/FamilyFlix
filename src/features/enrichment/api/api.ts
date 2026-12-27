import type {
  ConflictChoices,
  Decision,
  EnrichmentRun,
  SeasonChoice,
  StartEnrichment,
} from '@/types';

/**
 * A start the route refused because a **Current enrichment run** is already
 * going — the `409`. The run hook answers it by reading that run.
 */
export class EnrichmentBusyError extends Error {
  constructor() {
    super('Details are already being fetched.');
    this.name = 'EnrichmentBusyError';
  }
}

const ENRICHMENT_ENDPOINT = '/api/enrichment';
const CURRENT_ENDPOINT = '/api/enrichment/current';

/**
 * Start a **Fetch details** and resolve the snapshot the route answered its
 * `201` with. A `409` rejects with {@link EnrichmentBusyError}; anything else
 * that is not a `201` with a plain `Error`.
 */
export async function startEnrichment(
  options: StartEnrichment
): Promise<EnrichmentRun> {
  const response = await fetch(ENRICHMENT_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });

  if (response.status === 409) {
    throw new EnrichmentBusyError();
  }
  if (!response.ok) {
    throw new Error(`POST ${ENRICHMENT_ENDPOINT} failed: ${response.status}`);
  }

  return (await response.json()) as EnrichmentRun;
}

/**
 * The **Current enrichment run**'s snapshot, or `null` when none is held —
 * the `404` is a state, not a failure.
 */
export async function fetchCurrentEnrichment(): Promise<EnrichmentRun | null> {
  const response = await fetch(CURRENT_ENDPOINT);

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`GET ${CURRENT_ENDPOINT} failed: ${response.status}`);
  }

  return (await response.json()) as EnrichmentRun;
}

const CANCEL_ENDPOINT = '/api/enrichment/current/cancel';

/**
 * _Stop_ and _Fetch again_: drop the **Current enrichment run**, aborting its
 * requests in flight. The route answers `204` whether or not one was held.
 */
export async function cancelEnrichment(): Promise<void> {
  const response = await fetch(CANCEL_ENDPOINT, { method: 'POST' });

  if (!response.ok) {
    throw new Error(`POST ${CANCEL_ENDPOINT} failed: ${response.status}`);
  }
}

const decisionEndpoint = (id: string) =>
  `/api/enrichment/current/decisions/${encodeURIComponent(id)}`;

/**
 * Search TMDB for `query` on Decision `id`, resolving the Decision as it now
 * stands — candidates in the picker, or the box kept with its line.
 */
export async function searchDecision(
  id: string,
  query: string
): Promise<Decision> {
  const url = `${decisionEndpoint(id)}/search`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });

  if (!response.ok) {
    throw new Error(`POST ${url} failed: ${response.status}`);
  }

  return (await response.json()) as Decision;
}

/** Pick candidate `tmdbId` for Decision `id`; the route answers `204`. */
export async function pickCandidate(id: string, tmdbId: number): Promise<void> {
  const url = `${decisionEndpoint(id)}/pick`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tmdbId }),
  });

  if (!response.ok) {
    throw new Error(`POST ${url} failed: ${response.status}`);
  }
}

/**
 * _Apply choices_ on `conflict` Decision `id`: the side chosen for each field.
 * The route answers `204`.
 */
export async function applyChoices(
  id: string,
  choices: ConflictChoices
): Promise<void> {
  const url = `${decisionEndpoint(id)}/apply`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ choices }),
  });

  if (!response.ok) {
    throw new Error(`POST ${url} failed: ${response.status}`);
  }
}

/** _Skip_: take Decision `id` off the list; the route answers `204`. */
export async function dismissDecision(id: string): Promise<void> {
  const url = decisionEndpoint(id);
  const response = await fetch(url, { method: 'DELETE' });

  if (!response.ok) {
    throw new Error(`DELETE ${url} failed: ${response.status}`);
  }
}

const BULK_DISMISS_ENDPOINT = '/api/enrichment/current/decisions/dismiss';

/**
 * _Skip all_: the ids posted as JSON, and the **Current enrichment run** the
 * route answers — the whole snapshot, every id it held let go. Any status but
 * a `200` rejects, and so does a request that could not be made.
 */
export async function dismissDecisions(ids: string[]): Promise<EnrichmentRun> {
  const response = await fetch(BULK_DISMISS_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  });

  if (response.status !== 200) {
    throw new Error(`POST ${BULK_DISMISS_ENDPOINT} failed: ${response.status}`);
  }
  return (await response.json()) as EnrichmentRun;
}

/**
 * A **Season choice** taken: the TMDB poster at `path` becomes season
 * `season`'s, and the route's `200` echo — that season's choice — resolves.
 * Anything else rejects.
 */
export async function saveSeasonPoster(
  season: number,
  path: string
): Promise<SeasonChoice> {
  const url = `${CURRENT_ENDPOINT}/seasons/${season}/poster`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  });

  if (!response.ok) {
    throw new Error(`POST ${url} failed: ${response.status}`);
  }
  return (await response.json()) as SeasonChoice;
}
