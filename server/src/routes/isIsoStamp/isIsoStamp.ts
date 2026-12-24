/** Whether a stamp is one the library writes: `toISOString`'s own form. */
export function isIsoStamp(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const at = new Date(value);
  return !Number.isNaN(at.getTime()) && at.toISOString() === value;
}
