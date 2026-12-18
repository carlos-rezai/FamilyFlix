import type { LibraryStorage } from '../../library';
import { sourceFoldersOf } from '../sourceFoldersOf/sourceFoldersOf';
import type { ExportContent } from '../writeExport/writeExport';
import type { TitlePick } from '@/types';

/**
 * What an **Export** writes: every film A to Z and every series' detail A to
 * Z, read over the Series tab's list, or, handed a **Pick**, only the titles
 * it names (an id the library does not hold left out); and each title's
 * **Source folder**, `sourceFoldersOf`'s rule.
 */
export function exportContent(
  storage: LibraryStorage,
  pick?: TitlePick
): ExportContent {
  const movieIds = pick === undefined ? null : new Set(pick.movieIds);
  const seriesIds = pick === undefined ? null : new Set(pick.seriesIds);
  return {
    movies: storage
      .listMovies({ sort: 'a-z' })
      .filter((movie) => movieIds === null || movieIds.has(movie.id)),
    series: storage
      .getSeriesHome({ sort: 'a-z' })
      .series.filter((each) => seriesIds === null || seriesIds.has(each.id))
      .flatMap((each) => storage.getSeriesDetail(each.id) ?? []),
    sourceFolders: sourceFoldersOf(storage.libraryTitles()),
  };
}
