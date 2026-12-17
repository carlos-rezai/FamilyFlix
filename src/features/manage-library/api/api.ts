import type {
  LibraryMovieTitle,
  LibrarySeriesTitle,
  LibraryTitle,
} from '@/types';

async function postClear<T extends LibraryTitle>(
  route: 'movies' | 'series',
  id: string
): Promise<T> {
  const endpoint = `/api/${route}/${encodeURIComponent(id)}/clear-details`;
  const response = await fetch(endpoint, { method: 'POST' });

  if (!response.ok) {
    throw new Error(`POST ${endpoint} failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

/**
 * **Clear details** on a film: the `200`'s **Library title**, the echo the
 * row redraws from. Anything else rejects.
 */
export function clearMovieDetails(id: string): Promise<LibraryMovieTitle> {
  return postClear<LibraryMovieTitle>('movies', id);
}

/** **Clear details** on a series — `clearMovieDetails`' twin. */
export function clearSeriesDetails(id: string): Promise<LibrarySeriesTitle> {
  return postClear<LibrarySeriesTitle>('series', id);
}
