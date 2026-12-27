import type { TitlePick } from '@/types';
import type { LibraryStorage } from '../../library';

/**
 * A **Pick** of every title `storage` holds, the films then the series, each
 * A–Z: what a suite hands a **Fetch details** over its whole library.
 */
export function everyTitle(
  storage: Pick<LibraryStorage, 'libraryTitles'>
): TitlePick {
  const { movies, series } = storage.libraryTitles();
  return {
    movieIds: movies.map(({ id }) => id),
    seriesIds: series.map(({ id }) => id),
  };
}
