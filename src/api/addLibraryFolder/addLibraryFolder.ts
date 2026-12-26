import { refusalSentence } from '@/api/refusalSentence/refusalSentence';
import type { LibraryFolder } from '@/types';

const FOLDERS_ENDPOINT = '/api/library-folders';

/**
 * What an add came to: the folder the route answered, or its one sentence. The
 * folder may be one already listed, its id the same and its path the new one:
 * a **Relocate**.
 */
export type AddFolderOutcome =
  | { kind: 'added'; folder: LibraryFolder }
  | { kind: 'refused'; sentence: string };

/**
 * List one folder. A `400` or `409` resolves with the route's own sentence,
 * because the screen draws it; any other failure rejects.
 */
export async function addLibraryFolder(
  path: string
): Promise<AddFolderOutcome> {
  const response = await fetch(FOLDERS_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  });

  if (response.status === 400 || response.status === 409) {
    const sentence = await refusalSentence(response);
    if (sentence !== null) {
      return { kind: 'refused', sentence };
    }
  }
  if (!response.ok) {
    throw new Error(`POST ${FOLDERS_ENDPOINT} failed: ${response.status}`);
  }

  return { kind: 'added', folder: (await response.json()) as LibraryFolder };
}
