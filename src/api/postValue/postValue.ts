import { postJson, type PostOptions } from '../postJson/postJson';

/**
 * The contract every single-signal save on the wire keeps: POST the value as
 * `{ value }`, reject anything but a 2xx, and answer with the value the route
 * echoed — falling back to what was sent only when the route says nothing
 * usable. The echo is the truth, because the route is what actually stored it.
 *
 * `isEcho` is the one part that differs between callers, and it is an argument
 * rather than a type check inside for a reason: whether a `null` echo is a
 * value or an absence is a **per-route** fact. The rating route can genuinely
 * store `null` — that is a cleared rating, and reading it as "no answer" would
 * let a failed clear look like a successful one — while a watched flag echoed
 * as `null` is a route answering with nonsense. Deciding that here, by
 * inspecting the value, would make one route's rule everybody's.
 *
 * A *missing* `value` key is the fallback case in both readings, and stays so:
 * `undefined` satisfies no caller's guard.
 *
 * This lives above `features/` because every save of one value keeps the
 * contract, whichever feature or app-wide preference it belongs to, and no
 * feature should be importing another's wire.
 */
export async function postValue<V>(
  endpoint: string,
  value: V,
  isEcho: (echoed: unknown) => echoed is V,
  options?: PostOptions
): Promise<V> {
  const response = await postJson(endpoint, { value }, options);
  const saved = (await response.json()) as { value?: unknown };
  return isEcho(saved.value) ? saved.value : value;
}
