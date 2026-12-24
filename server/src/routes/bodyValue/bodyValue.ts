/** `value` off a `{ value }` body, or `undefined` for any other shape. */
export function bodyValue(body: unknown): unknown {
  return typeof body === 'object' && body !== null
    ? (body as { value?: unknown }).value
    : undefined;
}
