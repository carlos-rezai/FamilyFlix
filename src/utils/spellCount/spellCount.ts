/**
 * A count and its word: the count with `en-US` separators, then the word in
 * the singular for one and in the plural otherwise, none included. The plural
 * is the word and an `s` unless one is given (`spellCount(6, 'series',
 * 'series')`). Every count the **Library tree** and its hosts print reads
 * through here, so a summary and its pill never disagree on `1,439`.
 */
export function spellCount(
  count: number,
  word: string,
  plural = `${word}s`
): string {
  return `${count.toLocaleString('en-US')} ${count === 1 ? word : plural}`;
}
