import {
  DEFAULT_MOVIE_SORT,
  type GenrePayload,
  type GenreQuery,
} from '@/types';
import { genreChain } from '@/utils/genreChain/genreChain';
import type { Browse } from '../browse/browse';

/** The genre-page aggregate: one genre in full, in one call. */
export interface GenreAggregate {
  getGenre(name: string, query?: Partial<GenreQuery>): GenrePayload;
  getGenreLess(query?: Partial<GenreQuery>): GenrePayload;
}

/**
 * Build the genre aggregate over the {@link Browse} slice — like
 * `createHome(browse)` beside it, a composition of the two browse queries the
 * repository already has, so no new SQL and no new repository primitive appear
 * here.
 *
 * `movies` is `listMovies` narrowed to the genre and carrying **no `limit`**:
 * this screen *is* the "View all" a genre row's fifteen cards link to, so a cap
 * here would leave the rest of a genre unreachable by any route in the app.
 * Everything a caller asks for — the search term, the order — is passed
 * straight through, so the search arm, the sorts and the assembly are the ones
 * the whole library already browses by rather than a second set that could
 * disagree with them.
 *
 * `total` is the genre's count from `listGenres()`, deliberately not
 * `movies.length`: it is the number "View all 214" already promised on the row,
 * and it has to stay that number while a search narrows the grid beneath it, so
 * the count line can read "12 of 214 titles". It is also what tells an empty
 * genre apart from a search that found nothing in a full one.
 *
 * Both the grid and the total follow **Genre membership**, decided in the
 * browse: under **Lead genre only** the page holds the films the genre leads,
 * so its total equals the first **Then pill**'s _Any_, and a genre no film
 * leads is the ordinary empty answer.
 *
 * The name is matched exactly as the library spells it, the way `?genre=`
 * already is, and echoed back verbatim — a genre the library does not hold is
 * an ordinary `{ total: 0, movies: [] }` rather than an error, because a stale
 * bookmark for an emptied genre is a normal "nothing here" and the screen still
 * has a heading to fill.
 *
 * The query is partial because a caller may name only the part it cares about;
 * an omitted sort — or an omitted query altogether — is the genre in the
 * library's default order.
 */
export function createGenre(browse: Browse): GenreAggregate {
  function getGenre(
    name: string,
    query: Partial<GenreQuery> = {}
  ): GenrePayload {
    const genre = browse.listGenres().find((entry) => entry.name === name);
    const { second, third, ...rest } = query;
    // A chain of the Genre alone would mean _filed first under it_, so it is
    // passed only once a second is picked.

    return {
      genre: name,
      total: genre?.count ?? 0,
      movies: browse.listMovies({
        ...rest,
        sort: query.sort ?? DEFAULT_MOVIE_SORT,
        genre: name,
        ...(second === undefined
          ? {}
          : { genreChain: genreChain(name, { second, third }) }),
      }),
    };
  }

  /**
   * The Genre page's `other` mode: every film with no genre, uncapped, since it
   * is the Other row's _View all_. It is asked by flag, never by a name, so a
   * genre the family spells _Other_ stays its own page. `genre` is blank, the
   * title being the screen's to draw, and `total` is the unfiltered count.
   */
  function getGenreLess(query: Partial<GenreQuery> = {}): GenrePayload {
    return {
      genre: '',
      total: browse.countGenreLess(),
      movies: browse.listMovies({
        ...query,
        sort: query.sort ?? DEFAULT_MOVIE_SORT,
        genreLessOnly: true,
      }),
    };
  }

  return { getGenre, getGenreLess };
}
