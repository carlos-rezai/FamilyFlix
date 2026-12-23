import type {
  GenrePayload,
  GenreQuery,
  HomePayload,
  LibraryQuery,
  MovieGridPayload,
  SeriesGenrePayload,
  SeriesHomePayload,
  SeriesRowsPayload,
} from '@/types';
import { postValue } from '@/api/postValue/postValue';
import { toGenreQueryParams, toLibraryQueryParams } from '@/utils';

/** The one aggregate the browse home loads — every section in one payload. */
const HOME_ENDPOINT = '/api/home';

/**
 * Where one genre is loaded from. The name travels in the path because it is
 * which screen this is, not a filter within it — the same way the app URL
 * spells it — and it is user data on its way into a URL, so it is encoded.
 */
const genreEndpoint = (name: string) =>
  `/api/genre/${encodeURIComponent(name)}`;

/**
 * The home endpoint narrowed by a query. The parameters are the settled
 * query's own — written by the same util the app URL is written by, so the
 * request can only ever ask for what the header is showing. An unfiltered home
 * asks a clean `/api/home`, because every part is omitted at its default.
 */
function homeUrl(query: LibraryQuery): string {
  const search = toLibraryQueryParams(query).toString();
  return search === '' ? HOME_ENDPOINT : `${HOME_ENDPOINT}?${search}`;
}

/**
 * Loads the home payload for one query: the in-progress movies as
 * `continueWatching`, plus a `rows` entry per populated genre, each capped at
 * 15 movies with the genre's true total alongside. Both sections are narrowed
 * by the same query, so the top of the screen can never disagree with the rest
 * of it. One request, never one per section. Rejects if the route answers with
 * anything but a 2xx.
 */
export async function fetchHomePayload(
  query: LibraryQuery
): Promise<HomePayload> {
  const response = await fetch(homeUrl(query));
  if (!response.ok) {
    throw new Error(`GET ${HOME_ENDPOINT} failed: ${response.status}`);
  }
  return (await response.json()) as HomePayload;
}

/**
 * The genre endpoint narrowed by a query. The parameters are the settled
 * query's own — written by the same util the app URL is written by, so the
 * request can only ever ask for what the genre header is showing. It carries no
 * `genre`, which is in the path, and no `rating`, which this screen has no
 * control for; a plain genre asks a clean `/api/genre/Action`, because both
 * parts are omitted at their defaults.
 */
function genreUrl(name: string, query: GenreQuery): string {
  const search = toGenreQueryParams(query).toString();
  const endpoint = genreEndpoint(name);
  return search === '' ? endpoint : `${endpoint}?${search}`;
}

/**
 * Loads one genre in full: the name as it was asked for, the genre's
 * **unfiltered** total, and the **uncapped** list of movies matching the query.
 * The whole screen in one answer, so the heading can never disagree with the
 * grid underneath it — and uncapped because this is what "View all" opens, so a
 * cap here would leave movies unreachable by any route in the app. Rejects if
 * the route answers with anything but a 2xx.
 */
export async function fetchGenrePayload(
  name: string,
  query: GenreQuery
): Promise<GenrePayload> {
  const url = genreUrl(name, query);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${genreEndpoint(name)} failed: ${response.status}`);
  }
  return (await response.json()) as GenrePayload;
}

/** Where the Genre page's `other` mode loads from: never `/api/genre/Other`. */
const GENRE_LESS_ENDPOINT = '/api/genre-less';

/**
 * Loads every film with no genre in full, the Genre page's `other` mode:
 * `fetchGenrePayload`'s shape and parameters with no name in the path. Rejects
 * if the route answers with anything but a 2xx.
 */
export async function fetchGenreLessPayload(
  query: GenreQuery
): Promise<GenrePayload> {
  const search = toGenreQueryParams(query).toString();
  const url =
    search === '' ? GENRE_LESS_ENDPOINT : `${GENRE_LESS_ENDPOINT}?${search}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${GENRE_LESS_ENDPOINT} failed: ${response.status}`);
  }
  return (await response.json()) as GenrePayload;
}

/** The Series tab in one payload: every series, and the episode total. */
const SERIES_ENDPOINT = '/api/series';

/**
 * Loads the Series tab for one **Library query**: the series it keeps, the
 * episode total across them — the tab's `N series · M episodes` — and the
 * Continue row, all narrowed alike. The parameters are written by the util the
 * app URL is, so an unfiltered tab asks a clean `/api/series`. Rejects if the
 * route answers with anything but a 2xx.
 */
export async function fetchSeriesHome(
  query: LibraryQuery
): Promise<SeriesHomePayload> {
  const search = toLibraryQueryParams(query).toString();
  const url = search === '' ? SERIES_ENDPOINT : `${SERIES_ENDPOINT}?${search}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${SERIES_ENDPOINT} failed: ${response.status}`);
  }
  return (await response.json()) as SeriesHomePayload;
}

/** Movies under **All**: every film the query keeps, and the Continue row. */
const MOVIES_ENDPOINT = '/api/movies';

/**
 * Loads Movies under the **All** **Row view** for one **Library query**: every
 * film it keeps, uncapped and in its sort, and the Continue row, narrowed
 * alike. An unfiltered grid asks a clean `/api/movies`. Rejects if the route
 * answers with anything but a 2xx.
 */
export async function fetchMovieGrid(
  query: LibraryQuery
): Promise<MovieGridPayload> {
  const search = toLibraryQueryParams(query).toString();
  const url = search === '' ? MOVIES_ENDPOINT : `${MOVIES_ENDPOINT}?${search}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${MOVIES_ENDPOINT} failed: ${response.status}`);
  }
  return (await response.json()) as MovieGridPayload;
}

/** Where one film's **Removed from Continue** is saved. */
const continueRemovedEndpoint = (id: string) =>
  `/api/movies/${encodeURIComponent(id)}/continue-removed`;

/** Where one series' is saved. */
const seriesContinueRemovedEndpoint = (id: string) =>
  `/api/series/${encodeURIComponent(id)}/continue-removed`;

/** What a continue-removed route accepts as an echo of what it stored. */
function isRemovedEcho(echoed: unknown): echoed is boolean {
  return typeof echoed === 'boolean';
}

/**
 * Takes one film out of the Continue Watching row, or puts it back, and
 * answers with the value stored: the wire contract in `postValue`. Rejects if
 * the save did not succeed.
 */
export function saveContinueRemoved(
  id: string,
  removed: boolean
): Promise<boolean> {
  return postValue(continueRemovedEndpoint(id), removed, isRemovedEcho);
}

/** {@link saveContinueRemoved} over a series, by the series' own id. */
export function saveSeriesContinueRemoved(
  id: string,
  removed: boolean
): Promise<boolean> {
  return postValue(seriesContinueRemovedEndpoint(id), removed, isRemovedEcho);
}

/** Series under **By genre**: the rows, Other, the favorites and Continue. */
const SERIES_ROWS_ENDPOINT = '/api/series/rows';

/**
 * Loads Series under **By genre** for one **Library query**, in
 * `fetchSeriesHome`'s shape: the parameters written by the util the app URL
 * is, so an unfiltered read asks a clean `/api/series/rows`. Rejects on
 * anything but a 2xx.
 */
export async function fetchSeriesRows(
  query: LibraryQuery
): Promise<SeriesRowsPayload> {
  const search = toLibraryQueryParams(query).toString();
  const url =
    search === '' ? SERIES_ROWS_ENDPOINT : `${SERIES_ROWS_ENDPOINT}?${search}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${SERIES_ROWS_ENDPOINT} failed: ${response.status}`);
  }
  return (await response.json()) as SeriesRowsPayload;
}

/**
 * Loads one genre of series in full, `fetchGenrePayload`'s rules over series:
 * the name encoded into the path, the genre query written by the util the app
 * URL is. Rejects on anything but a 2xx.
 */
export async function fetchSeriesGenrePayload(
  name: string,
  query: GenreQuery
): Promise<SeriesGenrePayload> {
  const endpoint = `/api/series/genre/${encodeURIComponent(name)}`;
  const search = toGenreQueryParams(query).toString();
  const response = await fetch(
    search === '' ? endpoint : `${endpoint}?${search}`
  );
  if (!response.ok) {
    throw new Error(`GET ${endpoint} failed: ${response.status}`);
  }
  return (await response.json()) as SeriesGenrePayload;
}

/** Where the series Genre page's `other` mode loads from. */
const SERIES_GENRE_LESS_ENDPOINT = '/api/series/genre-less';

/**
 * Loads every series with no genre in full, `fetchGenreLessPayload`'s rules
 * over series. Rejects on anything but a 2xx.
 */
export async function fetchSeriesGenreLessPayload(
  query: GenreQuery
): Promise<SeriesGenrePayload> {
  const search = toGenreQueryParams(query).toString();
  const response = await fetch(
    search === ''
      ? SERIES_GENRE_LESS_ENDPOINT
      : `${SERIES_GENRE_LESS_ENDPOINT}?${search}`
  );
  if (!response.ok) {
    throw new Error(
      `GET ${SERIES_GENRE_LESS_ENDPOINT} failed: ${response.status}`
    );
  }
  return (await response.json()) as SeriesGenrePayload;
}
