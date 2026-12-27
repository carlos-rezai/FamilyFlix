/**
 * The Series tab, as a route — `/?tab=series`, `moviePath`'s precedent: the
 * library home with its **Library tabs** on Series. Two screens name it: the
 * series page's **Landing** and a series delete's.
 *
 * Pure, so it always yields the same route.
 */
export function seriesTabPath(): string {
  return '/?tab=series';
}
