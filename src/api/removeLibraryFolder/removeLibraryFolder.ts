import { refusalSentence } from '@/api/refusalSentence/refusalSentence';

const FOLDERS_ENDPOINT = '/api/library-folders';

/** What a remove came to: the folder taken off, or the route's sentence. */
export type RemoveFolderOutcome =
  | { kind: 'removed' }
  | { kind: 'refused'; sentence: string };

/**
 * Take one folder off the list. Its titles stay. A `409`: linked videos play
 * from the folder, resolves with the route's own sentence, because the
 * screen draws it; any other failure rejects.
 */
export async function removeLibraryFolder(
  id: string
): Promise<RemoveFolderOutcome> {
  const url = `${FOLDERS_ENDPOINT}/${encodeURIComponent(id)}`;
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

  return { kind: 'removed' };
}
