/**
 * A **Genre chain** as the grid's empty states name it: the Genre, then each
 * pick after it, joined the way the **Then pills** read left to right
 * (`Horror, then Comedy, then Drama`).
 *
 * Pure, so the same chain always reads the same way.
 */
export function genreChainLabel(chain: readonly string[]): string {
  return chain.join(', then ');
}
