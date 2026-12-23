/**
 * How a save is sent, over and above the contract itself.
 *
 * One option, for one caller: the player's write on its way out of the screen,
 * which has to outlive the page being torn down around it. Every other save
 * happens while its screen is still there and asks for none of this.
 */
export interface PostOptions {
  /**
   * Whether the browser should finish the request even if the page goes away.
   * Left unset on an ordinary save: the budget `keepalive` draws on is small,
   * and spending it on writes nothing is racing is what would exhaust it.
   */
  keepalive?: boolean;
}

/**
 * The wire's plain JSON POST: sends `body`, answers with the response on a
 * 2xx and rejects anything else, naming the endpoint and the status. What the
 * answer holds is the caller's to read; a save of one value is `postValue`'s
 * contract, which stands on this.
 *
 * It sits in `api/` because two features post a body that is not one value:
 * a series' **Watch marks** and _Undo_, and a film's _Undo_.
 */
export async function postJson(
  endpoint: string,
  body: unknown,
  { keepalive }: PostOptions = {}
): Promise<Response> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive,
  });

  if (!response.ok) {
    throw new Error(`POST ${endpoint} failed: ${response.status}`);
  }
  return response;
}
