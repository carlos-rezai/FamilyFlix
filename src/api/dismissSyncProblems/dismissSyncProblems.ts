import { pressSyncProblem } from '@/api/pressSyncProblem/pressSyncProblem';

/**
 * **Dismiss** on the **Last sync**'s **Problems**, one or many: its review's
 * _Skip_, and the **Movie form**'s _Skip this one_ opened from it.
 */
export const dismissSyncProblems = (ids: string[]): Promise<void> =>
  pressSyncProblem('dismiss', { ids });
