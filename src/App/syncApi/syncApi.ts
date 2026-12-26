import { refusalSentence } from '@/api/refusalSentence/refusalSentence';
import type { CurrentSync, StartSync } from '@/types';

const SYNC_ENDPOINT = '/api/sync';

async function readRun(endpoint: string): Promise<CurrentSync | null> {
  const response = await fetch(endpoint);
  if (!response.ok) {
    throw new Error(`GET ${endpoint} failed: ${response.status}`);
  }
  return (await response.json()) as CurrentSync | null;
}

/** The **Current sync**, live or finished, or `null` when there is none. */
export const fetchCurrentSync = () => readRun(`${SYNC_ENDPOINT}/current`);

/** The **Last sync**, or `null` when none has finished. */
export const fetchLastSync = () => readRun(`${SYNC_ENDPOINT}/last`);

/**
 * Cancel the live sync, resolving once it has stopped, and with none live as
 * well. A refusal rejects with an `Error` whose message is the sentence to
 * draw.
 */
export async function cancelSync(): Promise<void> {
  const response = await fetch(`${SYNC_ENDPOINT}/current/cancel`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error(
      (await refusalSentence(response)) ?? 'Could not cancel the sync.'
    );
  }
}

/**
 * Start a **Library sync** and resolve its first snapshot. A refusal rejects
 * with an `Error` whose message is the sentence to draw.
 */
export async function startSync(from: StartSync): Promise<CurrentSync> {
  const response = await fetch(SYNC_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(from),
  });
  if (!response.ok) {
    throw new Error(
      (await refusalSentence(response)) ?? 'Could not start the sync.'
    );
  }
  return (await response.json()) as CurrentSync;
}
