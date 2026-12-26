import { pressSyncProblem } from '@/api/pressSyncProblem/pressSyncProblem';
import type { SheetChoices } from '@/types';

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
