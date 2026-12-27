let handedOut = 0;

/**
 * A key for a row just picked on the **Movie form**, never handed out twice
 * while the app runs: a counter of the form's own would start again on a
 * remount, over rows the **Form memory** brought back.
 */
export function nextRowKey(prefix: string): string {
  handedOut += 1;
  return `${prefix}-${handedOut}`;
}
