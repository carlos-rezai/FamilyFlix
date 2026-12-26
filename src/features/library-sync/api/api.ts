import { pressSyncProblem } from '@/api/pressSyncProblem/pressSyncProblem';
import type { SheetChoices, SyncProblem } from '@/types';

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
