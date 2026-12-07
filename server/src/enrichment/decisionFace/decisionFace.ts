import type { Candidate } from '@/types';
import { releaseYear } from '../fetchedFields/fetchedFields';
import { matchScore, type TitledYear } from '../matchScore/matchScore';
import type { TmdbMovieResult, TmdbTvResult } from '../tmdbClient/tmdbClient';
import { TMDB_OWN_ORIGIN, type TmdbOrigin } from '../tmdbOrigin/tmdbOrigin';
import {
  tmdbGenreName,
  tmdbGenres,
  tmdbTvGenreName,
} from '../tmdbGenres/tmdbGenres';

/** How many candidates an `ambiguous` **Decision** carries. */
export const CANDIDATE_CAP = 3;

/**
 * Pure: where the review's candidate posters load from under a **TMDB
 * origin**: its art host at TMDB's `w185` size.
 */
export function candidatePosterBase(origin: TmdbOrigin): string {
  return origin.image.replace(/\/original$/, '/w185');
}

/** Where the review's candidate posters load from, straight off TMDB. */
export const CANDIDATE_POSTER_BASE = candidatePosterBase(TMDB_OWN_ORIGIN);

/** A `missing` Decision's reason when the title itself matched nothing. */
export const NO_MATCH_REASON =
  'Nothing on TMDB matched this title, with or without its year.';

/** A `missing` Decision's reason when a search typed in the review did. */
export const noMatchFor = (query: string): string =>
  `Nothing on TMDB matched “${query}”.`;

/** A `conflict` Decision's reason. */
export const CONFLICT_REASON =
  'TMDB has different values for fields you already filled in.';

/** A search result as `matchScore` reads it. */
export function titledYear(result: TmdbMovieResult): TitledYear {
  return { title: result.title, year: releaseYear(result.release_date) };
}

/** A TMDB genre id → TMDB's name for it: the movie list's, or the TV list's. */
type GenreName = (id: number) => string | null;

/** The first of a result's genres the **Genre pool** holds, or `null`. */
function poolGenre(
  ids: readonly number[],
  genreName: GenreName
): string | null {
  for (const id of ids) {
    const name = genreName(id);
    const [genre] = name === null ? [] : tmdbGenres([name]);
    if (genre !== undefined) return genre;
  }
  return null;
}

/**
 * Pure: the best three results by **Match score** against `ours`, as the
 * picker's **Candidates** — the genre off the pool, the language upper-cased,
 * the poster under `posterBase`, TMDB's own image host unless told another.
 */
export function candidatesFor(
  ours: TitledYear,
  results: readonly TmdbMovieResult[],
  genreName: GenreName = tmdbGenreName,
  posterBase: string = CANDIDATE_POSTER_BASE
): Candidate[] {
  return results
    .map(
      (result): Candidate => ({
        tmdbId: result.id,
        title: result.title,
        year: releaseYear(result.release_date),
        genre: poolGenre(result.genre_ids, genreName),
        language: result.original_language
          ? result.original_language.toUpperCase()
          : null,
        posterUrl:
          result.poster_path === null
            ? null
            : `${posterBase}${result.poster_path}`,
        score: matchScore(ours, titledYear(result)),
      })
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, CANDIDATE_CAP);
}

const COUNT_WORDS = [
  'No',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
  'Twenty',
];

/** Pure: an `ambiguous` reason, the count of releases spelled out to twenty. */
export function ambiguousReason(count: number): string {
  const spelled = COUNT_WORDS[count] ?? String(count);
  return count === 1
    ? `${spelled} release shares this title. Pick the right one.`
    : `${spelled} releases share this title. Pick the right one.`;
}

/** What a Decision shows for a search: its kind, reason, query and picker. */
export type DecisionFace =
  | {
      kind: 'ambiguous';
      reason: string;
      query: string;
      candidates: Candidate[];
    }
  | { kind: 'missing'; reason: string; query: string };

/**
 * Pure: what a search came to, as the Decision's face — candidates in the
 * picker, or the box kept with `missingReason`.
 */
export function decisionFace(
  ours: TitledYear,
  query: string,
  results: readonly TmdbMovieResult[],
  missingReason: string,
  posterBase: string = CANDIDATE_POSTER_BASE,
  genreName: GenreName = tmdbGenreName
): DecisionFace {
  if (results.length === 0) {
    return { kind: 'missing', reason: missingReason, query };
  }
  return {
    kind: 'ambiguous',
    reason: ambiguousReason(results.length),
    query,
    candidates: candidatesFor(ours, results, genreName, posterBase),
  };
}

/** A TV search result in a film's shape: its `name` the title, first aired the release. */
function asMovieResult(result: TmdbTvResult): TmdbMovieResult {
  return {
    id: result.id,
    title: result.name,
    original_title: result.original_name,
    release_date: result.first_air_date,
    genre_ids: result.genre_ids,
    original_language: result.original_language,
    poster_path: result.poster_path,
    vote_average: result.vote_average,
  };
}

/** A TV search result as `matchScore` reads it: `name`, the first air year. */
export function tvTitledYear(result: TmdbTvResult): TitledYear {
  return titledYear(asMovieResult(result));
}

/**
 * Pure: `decisionFace` for a series' search — each show's `name` and
 * `first_air_date` read as a film's title and release, so its **Candidates**
 * are shaped exactly as a film's.
 */
export function tvDecisionFace(
  ours: TitledYear,
  query: string,
  results: readonly TmdbTvResult[],
  missingReason: string,
  posterBase: string = CANDIDATE_POSTER_BASE
): DecisionFace {
  return decisionFace(
    ours,
    query,
    results.map(asMovieResult),
    missingReason,
    posterBase,
    tmdbTvGenreName
  );
}
