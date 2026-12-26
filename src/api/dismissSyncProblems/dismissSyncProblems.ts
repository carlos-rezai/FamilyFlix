import { pressSyncProblem } from '@/api/pressSyncProblem/pressSyncProblem';

/**
 * **Dismiss** on the **Last sync**'s **Problems**, one or many: its review's
 * _Skip_, and the **Movie form**'s _Skip this one_ opened from it.
 */
export async function dismissSyncProblems(ids: string[]): Promise<void> {
  await pressSyncProblem('dismiss', { ids });
}
