import { refusalSentence } from '@/api/refusalSentence/refusalSentence';
import type { SheetChoices } from '@/types';

const PROBLEMS_ENDPOINT = '/api/sync/problems';

/** What a press that got no sentence of the server's own is told. */
const FAILED = 'That didn’t work. Try again.';

/**
 * Post one press on the **Last sync**'s **Problems**. A `404` resolves as a
 * settled one does, since both mean the Problem is not there any more; any
 * other refusal rejects with an `Error` whose message is the sentence to draw.
 */
async function press(path: string, body?: unknown): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${PROBLEMS_ENDPOINT}/${path}`, {
      method: 'POST',
      ...(body === undefined
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
    });
  } catch {
    throw new Error(FAILED);
  }
  if (!response.ok && response.status !== 404) {
    throw new Error((await refusalSentence(response)) ?? FAILED);
  }
}

const one = (id: string, name: string): string =>
  `${encodeURIComponent(id)}/${name}`;

/** _Skip_, one or many. */
export const dismissProblems = (ids: string[]) => press('dismiss', { ids });

/** _Import all as guessed_. */
export const importAllGuessed = (ids: string[]) =>
  press('import-guessed', { ids });

/** _Take out of library_, or its episodes. */
export const takeOutProblem = (id: string) => press(one(id, 'take-out'));

/** _Import as_. */
export const importProblem = (id: string) => press(one(id, 'import'));

/** _Apply choices_ on a `differs`. */
export const applyChoices = (id: string, choices: SheetChoices) =>
  press(one(id, 'apply'), { choices });

/** A **Candidate folder** pressed. */
export const pickFolder = (id: string, folder: string) =>
  press(one(id, 'pick'), { folder });
