import type { GenreQuery } from '@/types';

/**
 * The **Genre chain** a page is on: the Genre, then the **Second genre** and
 * the **Third genre** as far as they are picked. A third without a second is
 * dropped, because the chain cannot skip a rank.
 *
 * The one builder of the chain: both aggregates, the routes and the grid's
 * empty state read it, so they can never disagree on what a page narrows by.
 */
export function genreChain(
  genre: string,
  picks: Pick<GenreQuery, 'second' | 'third'>
): string[] {
  const { second, third } = picks;
  if (second === undefined) {
    return [genre];
  }
  return third === undefined ? [genre, second] : [genre, second, third];
}
