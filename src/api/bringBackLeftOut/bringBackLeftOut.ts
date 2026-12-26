import { refusalSentence } from '@/api/refusalSentence/refusalSentence';

const FOLDERS_ENDPOINT = '/api/library-folders';

/** What a **Bring back** came to: forgotten, or the route's sentence. */
export type BringBackOutcome =
  | { kind: 'broughtBack' }
  | { kind: 'refused'; sentence: string };

/**
 * **Bring back**: forget one folder's **Left-out videos**, so the next run
 * that reads the folder adds them again. A `409`, while a sync is live,
 * resolves with the route's own sentence; any other failure rejects.
 */
export async function bringBackLeftOut(id: string): Promise<BringBackOutcome> {
  const url = `${FOLDERS_ENDPOINT}/${encodeURIComponent(id)}/left-out`;
  const response = await fetch(url, { method: 'DELETE' });

  if (response.status === 409) {
    const sentence = await refusalSentence(response);
    if (sentence !== null) {
      return { kind: 'refused', sentence };
    }
  }
  if (!response.ok) {
    throw new Error(`DELETE ${url} failed: ${response.status}`);
  }

  return { kind: 'broughtBack' };
}
