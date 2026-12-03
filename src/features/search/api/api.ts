import type { GenreListPayload } from '@/types';

/** The list the Genre dropdown is built from — its own endpoint, not the home's. */
const GENRES_ENDPOINT = '/api/genres';

/**
 * Loads the genre list: every populated genre with its count, plus the
 * library's movie total for the "All Genres" row.
 *
 * Asked with no query string, deliberately — the counts describe the whole
 * library rather than the settled query, so the list cannot reshuffle under a
 * finger already reaching for it. Rejects if the route answers with anything
 * but a 2xx; swallowing that is the hook's job, not this one's.
 */
export async function fetchGenreList(): Promise<GenreListPayload> {
  const response = await fetch(GENRES_ENDPOINT);
  if (!response.ok) {
    throw new Error(`GET ${GENRES_ENDPOINT} failed: ${response.status}`);
  }
  return (await response.json()) as GenreListPayload;
}

/** The Series tab's list: the same shape, counted in series. */
const SERIES_GENRES_ENDPOINT = '/api/series/genres';

/**
 * Loads the Series tab's genre list: every genre series carry, counted in
 * series, and the series total for the "All Genres" row — `fetchGenreList`'s
 * contract over the other shelf. Rejects if the route answers with anything
 * but a 2xx.
 */
export async function fetchSeriesGenreList(): Promise<GenreListPayload> {
  const response = await fetch(SERIES_GENRES_ENDPOINT);
  if (!response.ok) {
    throw new Error(`GET ${SERIES_GENRES_ENDPOINT} failed: ${response.status}`);
  }
  return (await response.json()) as GenreListPayload;
}

/** The films' Genre pages, whose `next` reads the **Next genres**. */
const GENRE_ENDPOINT = '/api/genre';

/** The series' Genre pages: the same `next`, counted in series. */
const SERIES_GENRE_ENDPOINT = '/api/series/genre';

/**
 * Loads the **Next genres** after a **Genre chain**: the genres the films that
 * begin with it carry next, counted, with how many films begin with it. The
 * chain is the Genre for the first **Then pill**, and the Genre and the
 * **Second genre** for the second. Rejects if the route answers with anything
 * but a 2xx.
 */
export function fetchNextGenres(
  chain: readonly string[]
): Promise<GenreListPayload> {
  return fetchNext(GENRE_ENDPOINT, chain);
}

/**
 * Loads the series' **Next genres** after a **Genre chain**:
 * `fetchNextGenres`' contract over the other shelf, counted in series.
 */
export function fetchNextSeriesGenres(
  chain: readonly string[]
): Promise<GenreListPayload> {
  return fetchNext(SERIES_GENRE_ENDPOINT, chain);
}

/** `<base>/<first>/next`, with `?second=` when the chain has a second. */
async function fetchNext(
  base: string,
  [genre, second]: readonly string[]
): Promise<GenreListPayload> {
  const after =
    second === undefined ? '' : `?second=${encodeURIComponent(second)}`;
  const endpoint = `${base}/${encodeURIComponent(genre)}/next${after}`;
  const response = await fetch(endpoint);
  if (!response.ok) {
    throw new Error(`GET ${endpoint} failed: ${response.status}`);
  }
  return (await response.json()) as GenreListPayload;
}
