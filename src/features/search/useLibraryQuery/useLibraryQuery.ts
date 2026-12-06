import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import {
  DEFAULT_MOVIE_SORT,
  type LibraryQuery,
  type MovieSort,
  type RatingBand,
} from '@/types';
import { parseLibraryQuery, ratingBandParam } from '@/utils';

import { useQueryParamWriter } from '@/hooks/useQueryParamWriter/useQueryParamWriter';

export interface UseLibraryQueryResult {
  /** The settled query the URL is currently carrying. */
  query: LibraryQuery;
  /** Write the search text; the empty string takes `q` back off the URL. */
  setSearch: (value: string) => void;
  /** Write the sort order; the default order takes `sort` back off the URL. */
  setSort: (value: MovieSort) => void;
  /** Write the **Rating band**; none ("All ratings") takes `rating` back off. */
  setRatingBand: (band: RatingBand | undefined) => void;
}

/**
 * The browse home's query, read from and written to the URL — the only place
 * it lives. Reading it from the router rather than from component state is
 * what lets `LibraryPage` stay pure composition, and what makes Back from a
 * movie land on the *filtered* view: the query was never in a component to
 * lose.
 *
 * Each setter owns exactly one parameter, so the controls can't clobber each
 * other, and omits its parameter at its default value — an unfiltered home is
 * a clean `/` with no query string to explain.
 *
 * Every write is a `replace`. A search settles many times on its way to the
 * term the parent meant, and none of those may cost a press of Back on the way
 * out of a movie.
 */
export function useLibraryQuery(): UseLibraryQueryResult {
  const [searchParams] = useSearchParams();

  const query = useMemo(() => parseLibraryQuery(searchParams), [searchParams]);

  const setParam = useQueryParamWriter();

  const setSearch = useCallback(
    (value: string) => setParam('q', value, ''),
    [setParam]
  );

  const setSort = useCallback(
    (value: MovieSort) => setParam('sort', value, DEFAULT_MOVIE_SORT),
    [setParam]
  );

  // No band is "All ratings", the absence of the filter, so it writes no
  // parameter at all.
  const setRatingBand = useCallback(
    (band: RatingBand | undefined) =>
      setParam('rating', band === undefined ? '' : ratingBandParam(band), ''),
    [setParam]
  );

  return { query, setSearch, setSort, setRatingBand };
}
