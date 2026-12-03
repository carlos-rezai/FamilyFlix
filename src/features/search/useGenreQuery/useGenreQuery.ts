import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import { DEFAULT_MOVIE_SORT, type GenreQuery, type MovieSort } from '@/types';
import { parseGenreQuery } from '@/utils';

import { useQueryParamWriter } from '@/hooks/useQueryParamWriter/useQueryParamWriter';

export interface UseGenreQueryResult {
  /** The settled query the URL is currently carrying. */
  query: GenreQuery;
  /** Write the search text; the empty string takes `q` back off the URL. */
  setSearch: (value: string) => void;
  /** Write the sort order; the default order takes `sort` back off the URL. */
  setSort: (value: MovieSort) => void;
  /**
   * Write the **Second genre**; _Any_, the empty pick, takes `second` off.
   * Either way the **Third genre** comes off with it.
   */
  setSecond: (value: string) => void;
  /** Write the **Third genre**; _Any_, the empty pick, takes `third` off. */
  setThird: (value: string) => void;
}

/**
 * One genre page's query, read from and written to the URL — the only place it
 * lives. A setter for the search, the sort and each **Then pill**'s pick, where
 * `useLibraryQuery` has a genre and a rating: the genre is the path this page
 * is routed by rather than a filter within it, and there is no rating control
 * on the screen to write a cut-off from.
 *
 * Reading it from the router rather than from component state is what lets
 * `GenrePage` stay pure composition, and what makes Back from a movie land on
 * the *narrowed* grid: the query was never in a component to lose.
 *
 * Each setter owns exactly one parameter, so the controls can't clobber each
 * other, and omits its parameter at its default value: a plain genre page is a
 * clean `/genre/Drama` with no query string to explain. The one exception is
 * the chain: a new **Second genre**, or _Any_, takes the **Third genre** off
 * with it, because a third only means something after the second it was
 * picked under.
 *
 * Every write is a `replace`. A search settles many times on its way to the
 * term the parent meant, and none of those may cost a press of Back on the way
 * out of the genre.
 */
export function useGenreQuery(): UseGenreQueryResult {
  const [searchParams] = useSearchParams();

  const query = useMemo(() => parseGenreQuery(searchParams), [searchParams]);

  const setParam = useQueryParamWriter();

  const setSearch = useCallback(
    (value: string) => setParam('q', value, ''),
    [setParam]
  );

  const setSort = useCallback(
    (value: MovieSort) => setParam('sort', value, DEFAULT_MOVIE_SORT),
    [setParam]
  );

  const setSecond = useCallback(
    (value: string) => setParam('second', value, '', ['third']),
    [setParam]
  );

  const setThird = useCallback(
    (value: string) => setParam('third', value, ''),
    [setParam]
  );

  return { query, setSearch, setSort, setSecond, setThird };
}
