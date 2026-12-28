import { pressSyncProblem } from '@/api/pressSyncProblem/pressSyncProblem';
import { refusalSentence } from '@/api/refusalSentence/refusalSentence';
import type {
  LibraryFolder,
  LibraryFolderView,
  SheetChoices,
  SyncProblem,
} from '@/types';

const FOLDERS_ENDPOINT = '/api/library-folders';

const folderEndpoint = (id: string): string =>
  `${FOLDERS_ENDPOINT}/${encodeURIComponent(id)}`;

/** A change to the **Library folders** refused, in the route's own sentence. */
export interface FolderRefusal {
  kind: 'refused';
  sentence: string;
}

/**
 * What an add came to. The folder may be one already listed, its id the same
 * and its path the new one: a **Relocate**.
 */
export type AddFolderOutcome =
  | { kind: 'added'; folder: LibraryFolder }
  | FolderRefusal;

/** What a remove came to. */
export type RemoveFolderOutcome = { kind: 'removed' } | FolderRefusal;

/** What a **Bring back** came to. */
export type BringBackOutcome = { kind: 'broughtBack' } | FolderRefusal;

/**
 * Why the route refused what was `asked`, for the screen to draw: read off a
 * status in `refusals`, `null` for a `2xx`. Any other failure rejects.
 */
async function refusalOf(
  asked: string,
  response: Response,
  refusals: readonly number[] = []
): Promise<FolderRefusal | null> {
  if (refusals.includes(response.status)) {
    const sentence = await refusalSentence(response);
    if (sentence !== null) {
      return { kind: 'refused', sentence };
    }
  }
  if (!response.ok) {
    throw new Error(`${asked} failed: ${response.status}`);
  }
  return null;
}

/**
 * The **Library folders** in the order added, each with its title count and
 * whether the disk could reach it just now. Any failure rejects.
 */
export async function fetchLibraryFolders(): Promise<LibraryFolderView[]> {
  const response = await fetch(FOLDERS_ENDPOINT);
  await refusalOf(`GET ${FOLDERS_ENDPOINT}`, response);
  return (await response.json()) as LibraryFolderView[];
}

/** List one folder. */
export async function addLibraryFolder(
  path: string
): Promise<AddFolderOutcome> {
  const response = await fetch(FOLDERS_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  });
  return (
    (await refusalOf(`POST ${FOLDERS_ENDPOINT}`, response, [400, 409])) ?? {
      kind: 'added',
      folder: (await response.json()) as LibraryFolder,
    }
  );
}

/**
 * Take one folder off the list. Its titles stay, so one that linked videos
 * play from is refused.
 */
export async function removeLibraryFolder(
  id: string
): Promise<RemoveFolderOutcome> {
  const url = folderEndpoint(id);
  const response = await fetch(url, { method: 'DELETE' });
  return (
    (await refusalOf(`DELETE ${url}`, response, [409])) ?? { kind: 'removed' }
  );
}

/**
 * **Bring back**: forget one folder's **Left-out videos**, so the next run
 * that reads the folder adds them again. Refused while a sync is live.
 */
export async function bringBackLeftOut(id: string): Promise<BringBackOutcome> {
  const url = `${folderEndpoint(id)}/left-out`;
  const response = await fetch(url, { method: 'DELETE' });
  return (
    (await refusalOf(`DELETE ${url}`, response, [409])) ?? {
      kind: 'broughtBack',
    }
  );
}

const one = (id: string, name: string): string =>
  `${encodeURIComponent(id)}/${name}`;

/** _Import all as guessed_. */
export const importAllGuessed = (ids: string[]) =>
  pressSyncProblem('import-guessed', { ids });

/** _Take out of library_, or its episodes. */
export const takeOutProblem = (id: string) =>
  pressSyncProblem(one(id, 'take-out'));

/** _Import as_. */
export const importProblem = (id: string) =>
  pressSyncProblem(one(id, 'import'));

/** _Apply choices_ on a `differs`. */
export const applyChoices = (id: string, choices: SheetChoices) =>
  pressSyncProblem(one(id, 'apply'), { choices });

/** A **Candidate folder** pressed. */
export const pickFolder = (id: string, folder: string) =>
  pressSyncProblem(one(id, 'pick'), { folder });

/**
 * A TMDB match pressed: whether it was saved, `false` for a **Problem** no
 * longer there, as when its title was deleted.
 */
export async function pickMatch(id: string, tmdbId: number): Promise<boolean> {
  const saved = await pressSyncProblem(one(id, 'match'), { tmdbId });
  return saved !== undefined;
}

/**
 * TMDB searched for a title as typed: the **Problem** as it now stands, or
 * `null` for one no longer there.
 */
export async function searchMatch(
  id: string,
  query: string
): Promise<SyncProblem | null> {
  const found = await pressSyncProblem(one(id, 'search'), { query });
  return found === undefined ? null : ((await found.json()) as SyncProblem);
}
