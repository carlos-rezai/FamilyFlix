import { refusalSentence } from '@/api/refusalSentence/refusalSentence';

const PROBLEMS_ENDPOINT = '/api/sync/problems';

/** What a press that got no sentence of the server's own is told. */
const FAILED = 'That didn’t work. Try again.';

/**
 * Post one press on the **Last sync**'s **Problems**. A `404` resolves as a
 * settled one does, since both mean the Problem is not there any more; any
 * other refusal rejects with an `Error` whose message is the sentence to draw.
 */
export async function pressSyncProblem(
  path: string,
  body?: unknown
): Promise<void> {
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
