import type {
  EpisodeFormRow,
  Genre,
  GenrePoolPayload,
  ImportProblemDetail,
  Movie,
  MovieFormValues,
  SeasonPosterSlot,
  Series,
} from '@/types';

import { refusalSentence } from '@/api/refusalSentence/refusalSentence';
import { movieFormData, seriesFormData } from '../formValues/formValues';

/** Where one movie that already exists is amended. */
const movieEndpoint = (id: string) => `/api/movies/${encodeURIComponent(id)}`;

/** Where the genres a film may be filed under are read — not the genre list. */
const GENRE_POOL_ENDPOINT = '/api/genres/pool';

/**
 * A resolve the route refused because the **Problem** is gone — the `404`:
 * dismissed meanwhile, or the run itself gone. The one refusal the form does
 * not stay standing for, because there is nothing left to resolve: it leaves
 * for the review. Told apart from
 * a `500` and a broken request, which stay plain errors.
 */
export class ProblemGoneError extends Error {
  constructor(readonly id: string) {
    super(`No such problem: ${id}`);
    this.name = 'ProblemGoneError';
  }
}

/**
 * A save the route refused in a sentence of its own, the `409` naming the
 * title that already plays a picked video, or the `400` of one that cannot be
 * taken. The form draws the sentence and stays standing.
 */
export class SaveRefusedError extends Error {
  constructor(readonly sentence: string) {
    super(sentence);
    this.name = 'SaveRefusedError';
  }
}

/**
 * The one send behind {@link updateMovie} and {@link updateSeries}: an edit's
 * body as a `PATCH`, and the record that came back.
 *
 * No `Content-Type` header is set, and that is not an omission: a multipart
 * body is nothing without its boundary, and only the platform knows the one it
 * generated.
 *
 * Rejects on anything but success, a `400` or `409` with a sentence as a
 * {@link SaveRefusedError}, so the form is left standing: the correction in it
 * is the only copy there is.
 */
async function sendEdit<Saved>(
  endpoint: string,
  body: FormData
): Promise<Saved> {
  const response = await fetch(endpoint, { method: 'PATCH', body });

  if (response.status === 400 || response.status === 409) {
    const sentence = await refusalSentence(response);
    if (sentence !== null) {
      throw new SaveRefusedError(sentence);
    }
  }
  if (!response.ok) {
    throw new Error(`PATCH ${endpoint} failed: ${response.status}`);
  }

  return (await response.json()) as Saved;
}

/**
 * Amends one movie that already exists, and answers with the record as it now
 * stands.
 *
 * The body is `movieFormData`'s, the same one a **Resolve** sends, which is
 * what makes the **Stored file** passthrough work: a film, a poster and tracks
 * the library already holds travel as the paths they already have, so fixing a
 * typo on a 12 GB film moves nothing on disk.
 *
 * A `PATCH` rather than a `PUT` because the record it amends is larger than the
 * form that sends it: the watch state, the favourite flag and the resume
 * position are all columns on this row that this screen has no field for and
 * must not silently reset.
 */
export function updateMovie(
  id: string,
  values: MovieFormValues
): Promise<Movie> {
  return sendEdit<Movie>(movieEndpoint(id), movieFormData(values));
}

/**
 * The **Series edit job**'s save, `PATCH /api/series/:id`: the series body, a
 * held row naming its episode and a held file travelling as its path — a
 * held **Season poster** too, and one taken away (a `held` slot now empty)
 * as a bare `seasonPoster`.
 */
export function updateSeries(
  id: string,
  values: MovieFormValues,
  episodes: readonly EpisodeFormRow[],
  seasonPosters: readonly SeasonPosterSlot[]
): Promise<Series> {
  return sendEdit<Series>(
    `/api/series/${encodeURIComponent(id)}`,
    seriesFormData(values, episodes, seasonPosters)
  );
}

/**
 * Loads the **Genre pool** — the whole seeded vocabulary the form draws as
 * chips, in migration order, including the genres no movie is tagged with yet.
 *
 * Its own call against its own endpoint, deliberately not `fetchGenreList`'s:
 * that one answers a **Filter dropdown**'s question — what is on the shelves,
 * and how much of each — and a form built on it could never create the
 * library's first Documentary.
 *
 * Asked with no query string: the pool is what may be picked, never a filtered
 * answer. It resolves the genres themselves rather than the envelope, which is
 * the route's business. Rejects if the pool could not be read; swallowing that
 * is the hook's job, not this one's.
 */
export async function fetchGenrePool(): Promise<Genre[]> {
  const response = await fetch(GENRE_POOL_ENDPOINT);

  if (!response.ok) {
    throw new Error(`GET ${GENRE_POOL_ENDPOINT} failed: ${response.status}`);
  }

  return ((await response.json()) as GenrePoolPayload).genres;
}

/** The route of one **Problem** of the **Last sync**, its id encoded. */
const problemEndpoint = (id: string): string =>
  `/api/sync/problems/${encodeURIComponent(id)}`;

/**
 * Throws what a refused resolve comes to: {@link ProblemGoneError} on the
 * `404`, {@link SaveRefusedError} with the server's sentence when it gave one,
 * else a plain error.
 */
async function refuseResolve(
  response: Response,
  id: string,
  endpoint: string
): Promise<never> {
  if (response.status === 404) {
    throw new ProblemGoneError(id);
  }
  const sentence = await refusalSentence(response);
  if (sentence !== null) {
    throw new SaveRefusedError(sentence);
  }
  throw new Error(`POST ${endpoint} failed: ${response.status}`);
}

/**
 * The **Problem detail** _Resolve_ prefills the **Movie form** from — the
 * problem, the **Sheet row**, the matched **Source folder** and its **Found
 * files** — or `null` on the `404`. A problem that is gone — dismissed, or the
 * run with it — is the signal to leave for the review, not a failure; a `500`
 * and a request that could not be made reject.
 */
export async function fetchProblem(
  id: string
): Promise<ImportProblemDetail | null> {
  const endpoint = problemEndpoint(id);
  const response = await fetch(endpoint);

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`GET ${endpoint} failed: ${response.status}`);
  }

  return (await response.json()) as ImportProblemDetail;
}

/**
 * _Save & continue_: the form's own multipart encoding — `movieFormData`'s,
 * with every **Found file** as its path and a picked one as bytes — posted to
 * the problem's own resolve route, and the movie the `201` answers with.
 *
 * It is the one route that may be handed a path under a Library folder. No
 * `Content-Type` is set, for {@link updateMovie}'s reason: the boundary is the
 * platform's.
 *
 * Rejects on anything but the `201`. A problem that is gone — the `404` —
 * rejects with {@link ProblemGoneError}, the signal to leave for the review;
 * a refusal with a sentence of the server's (a video already held, a path
 * under no Library folder) with {@link SaveRefusedError}, which the form
 * draws; a request that could not be made with a plain `Error`. The form still
 * stands after any of those, with everything in it.
 */
export async function resolveProblem(
  id: string,
  values: MovieFormValues
): Promise<Movie> {
  const endpoint = `${problemEndpoint(id)}/resolve`;
  const response = await fetch(endpoint, {
    method: 'POST',
    body: movieFormData(values),
  });

  if (!response.ok) {
    return refuseResolve(response, id, endpoint);
  }

  return (await response.json()) as Movie;
}

/**
 * The **Series Resolve**'s _Save & continue_: the series body, each found
 * video as its `episode` field's `videoPath`, posted to the problem's own
 * resolve route — which creates the series or joins the held one. A `404`
 * rejects with {@link ProblemGoneError}, as the film's resolve does.
 */
export async function resolveSeriesProblem(
  id: string,
  values: MovieFormValues,
  episodes: readonly EpisodeFormRow[]
): Promise<Series> {
  const endpoint = `${problemEndpoint(id)}/resolve`;
  const response = await fetch(endpoint, {
    method: 'POST',
    // A Series Resolve draws no Season posters, so it sends none.
    body: seriesFormData(values, episodes, []),
  });

  if (!response.ok) {
    return refuseResolve(response, id, endpoint);
  }

  return (await response.json()) as Series;
}

const containingEndpoint = (path: string) =>
  `/api/library-folders/containing?path=${encodeURIComponent(path)}`;

/**
 * The listed **Library folder** a picked video's path lies under, or `null`
 * — asked the moment a Resolve's video is picked, to say whether it is linked.
 */
export async function containingFolder(path: string): Promise<string | null> {
  const response = await fetch(containingEndpoint(path));
  if (!response.ok) {
    throw new Error(
      `GET /api/library-folders/containing failed: ${response.status}`
    );
  }
  const { libraryFolderId } = (await response.json()) as {
    libraryFolderId: string | null;
  };
  return libraryFolderId;
}
