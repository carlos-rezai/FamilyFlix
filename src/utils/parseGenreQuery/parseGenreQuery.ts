import { DEFAULT_MOVIE_SORT, type GenreQuery } from '@/types';
import { isMovieSort } from '@/utils';

/**
 * Turns the URL's query string into the **settled query** one genre page is
 * looking at: `q`, `sort` and the **Genre chain**'s `second` and `third`,
 * under the same wire names the app URL and `GET /api/genre/:name` share, and
 * with the same rules for a stale, hand-edited or hostile URL: a parameter that
 * is absent falls back to its default, an empty value means the same as absent,
 * and anything this screen doesn't read is ignored rather than rejected — an
 * old bookmark still opens. A `third` without a `second` is dropped, because
 * the chain cannot skip a rank; a stale pick is kept as written, so its pill
 * can show it and offer the way out.
 *
 * Pure, so the same URL always yields the same query.
 *
 * Deliberately **not** `parseLibraryQuery` with the extra parts made optional.
 * A single parametrised parser would happily read a `genre` and a `rating` here
 * — the genre contradicting the path the page is routed by, the rating
 * narrowing a grid that has no control to show a cut-off with. That does not
 * surface as a crash; it surfaces as a screen quietly disagreeing with itself.
 * Ignoring both is the contract, not an omission, so both are tested for.
 *
 * `isMovieSort` is shared with its library-query sibling for the reason that
 * guard exists: two parsers that each decide what a sort is are two sets of
 * rules that can come to disagree.
 */
export function parseGenreQuery(params: URLSearchParams): GenreQuery {
  const query: GenreQuery = { sort: DEFAULT_MOVIE_SORT };

  // A cleared box leaves `?q=` behind on some paths; it is not a search for
  // the empty string, it is no search within the genre at all.
  const search = params.get('q');
  if (search !== null && search !== '') {
    query.search = search;
  }

  // An order the app doesn't know is not a bad request here, only a URL worth
  // ignoring: the genre opens in the order it has always opened in rather than
  // asking the route for something it would refuse.
  const sort = params.get('sort');
  if (sort !== null && isMovieSort(sort)) {
    query.sort = sort;
  }

  // The **Second genre**: an empty one is no pick, as an empty `q` is no
  // search.
  const second = params.get('second');
  if (second !== null && second !== '') {
    query.second = second;

    // The **Third genre**, read only after a second: the chain cannot skip a
    // rank, so a lone third is dropped.
    const third = params.get('third');
    if (third !== null && third !== '') {
      query.third = third;
    }
  }

  // `genre` and `rating` are read by neither branch above, on purpose. The
  // genre is the route; a rating has nothing on this screen to show it with.
  return query;
}
