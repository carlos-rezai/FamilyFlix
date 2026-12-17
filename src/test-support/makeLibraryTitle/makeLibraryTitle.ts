import type { LibraryMovieTitle, LibrarySeriesTitle } from '@/types';

/**
 * A complete film **Library title** for a test, overriding only what that
 * test cares about — `makeEnrichmentRun`'s rule. The default is a copied film
 * the family added by hand: its Media folder as its path, no **Linked
 * files**, no original, its own details, one file; under _Added in
 * FamilyFlix_, named by its Media folder, unrated, with no genres.
 */
export function makeLibraryMovie(
  overrides: Partial<LibraryMovieTitle> = {}
): LibraryMovieTitle {
  return {
    kind: 'movie',
    id: 'm1',
    title: 'Coco',
    year: 2017,
    path: 'C:\\FamilyFlix\\media\\coco-2017',
    linkedFiles: null,
    originalPath: null,
    details: 'own',
    files: 1,
    libraryFolderId: null,
    folderName: 'coco-2017',
    genres: [],
    rating: null,
    tmdbScore: null,
    ...overrides,
  };
}

/**
 * {@link makeLibraryMovie}'s series twin: a copied show with one season of
 * eight episodes, still running.
 */
export function makeLibrarySeries(
  overrides: Partial<LibrarySeriesTitle> = {}
): LibrarySeriesTitle {
  return {
    kind: 'series',
    id: 's1',
    title: 'Bluey',
    year: 2018,
    endYear: null,
    path: 'C:\\FamilyFlix\\media\\bluey-2018',
    linkedFiles: null,
    originalPath: null,
    details: 'own',
    seasons: 1,
    episodes: 8,
    libraryFolderId: null,
    folderName: 'bluey-2018',
    genres: [],
    rating: null,
    tmdbScore: null,
    ...overrides,
  };
}
