/**
 * A **Genre chain** as the grid's empty states name it, read the way the
 * **Then pills** are captioned: the Genre, _with_ the first pick, _and_ the
 * second (`Horror with Comedy and Drama`). A Genre alone is itself.
 *
 * Pure, so the same chain always reads the same way.
 */
export function genreChainLabel(chain: readonly string[]): string {
  const [genre, ...picks] = chain;
  if (picks.length === 0) {
    return genre ?? '';
  }
  return `${genre} with ${picks.join(' and ')}`;
}
