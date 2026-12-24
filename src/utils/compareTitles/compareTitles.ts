/** ASCII letters folded, and no others. */
const folded = (title: string) =>
  title.replace(/[A-Z]/g, (letter) => letter.toLowerCase());

/**
 * Two titles A to Z, for `sort`: the order the stored lists are read in
 * (`COLLATE NOCASE`), so titles merged from several keep the order each holds.
 */
export function compareTitles(a: string, b: string): number {
  const left = folded(a);
  const right = folded(b);
  return left < right ? -1 : left > right ? 1 : 0;
}
