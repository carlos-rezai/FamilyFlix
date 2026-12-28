import { refusalSentence } from '@/api/refusalSentence/refusalSentence';

const PROBLEMS_ENDPOINT = '/api/sync/problems';

/** What a press that got no sentence of the server's own is told. */
const FAILED = 'That didn’t work. Try again.';

/**
 * Post one press on the **Last sync**'s **Problems**, answering the response.
 * A `404` resolves too, with `undefined`: the Problem is not there any more,
 * which most presses take as settled. Any other refusal rejects with an
 * `Error` whose message is the sentence to draw.
 */
export async function pressSyncProblem(
  path: string,
  body?: unknown
): Promise<Response | undefined> {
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
  if (response.status === 404) {
    return undefined;
  }
  if (!response.ok) {
    throw new Error((await refusalSentence(response)) ?? FAILED);
  }
  return response;
}
