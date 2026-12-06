import { DEFAULT_MOVIE_SORT, type LibraryQuery } from '@/types';
import { isMovieSort, parseRatingBand } from '@/utils';

/**
 * Turns the URL's query string into the **settled query** the browse home is
 * looking at. `?q=` is the wire name the app URL and `GET /api/home` share, and
 * this is the one place a stale, hand-edited or hostile URL is made safe: a
 * parameter that is absent falls back to its default, an empty value means the
 * same as absent, and anything this slice doesn't read is left alone rather
 * than rejected — a bookmark from an older build still opens. A held
 * `?quality=` or `?genre=`, from a build that filtered the home by quality or
 * by genre, is read past and narrows nothing; it stays on the URL.
 *
 * Pure, so the same URL always yields the same query.
 *
 * A util rather than a feature-local helper for the same reason as
 * `isMovieSort` and `parseRatingBand`, which it is built from: two features
 * read the settled query out of the URL independently — the search feature to
 * draw the pills, the library feature to build the home request — and a
 * second parser is a second set of rules that can come to disagree with this
 * one. That does not show up as a crash; it shows up as the request narrowing
 * on something the pill does not show, or the miss message naming a filter the
 * request ignored. A screen contradicting itself.
 */
export function parseLibraryQuery(params: URLSearchParams): LibraryQuery {
  const query: LibraryQuery = { sort: DEFAULT_MOVIE_SORT };

  // A cleared box leaves `?q=` behind on some paths; it is not a search for
  // the empty string, it is no search at all.
  const search = params.get('q');
  if (search !== null && search !== '') {
    query.search = search;
  }

  // An order the app doesn't know is not a bad request here, only a URL worth
  // ignoring: the home opens in the order it has always opened in rather than
  // asking the route for something it would refuse.
  const sort = params.get('sort');
  if (sort !== null && isMovieSort(sort)) {
    query.sort = sort;
  }

  // Only a chip the dropdown can produce reads as a band, so a hand-edited
  // `?rating=` can never narrow the library behind a pill still saying "All
  // ratings". `rating` is the wire name the app URL and the route share;
  // `ratingBand` is the domain's.
  const ratingBand = parseRatingBand(params.get('rating'));
  if (ratingBand !== undefined) {
    query.ratingBand = ratingBand;
  }

  return query;
}
