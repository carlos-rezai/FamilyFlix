/**
 * The repository's read contracts — how the library is queried and what comes
 * back. Every shape here is a way of asking for {@link Movie} records, not a
 * different record.
 */

import type { Genre, Movie } from './movie';
import type { PlaylistContinueEntry } from './playlists';

/**
 * The **wire's** sort vocabulary: every order a URL may name, a route will
 * answer to, and the Sort dropdown can show. Each maps to one ORDER BY:
 * - `recently-added` — `created_at DESC` (newest first), `id` tiebreak.
 * - `a-z` — `title` ascending, case-insensitive.
 * - `year` — `year DESC` (newest first); unknown year (`null`) sorts last.
 * - `highest-rated` — `rating DESC`; unrated (`null`) sorts last.
 * - `unwatched-first` — unwatched, then in-progress, then watched; title A–Z within each.
 *
 * `listMovies` knows one order more than these five — see {@link ListSort}. The
 * list stops here because a sort a URL can name must be one a control can undo:
 * `last-watched` has no option in the prototype's Sort menu, so a
 * `?sort=last-watched` the route honoured would leave the family looking at an
 * order nothing on the screen could take them back out of. The repository is
 * under no such obligation — the Continue Watching row asks it for that order
 * from code, not from an address bar — so the wider vocabulary sits beside this
 * list rather than in it, and validating against this list is precisely what
 * keeps the extra member unreachable from outside.
 *
 * The list is a value rather than only a type because both build targets have
 * to *check* a sort at runtime as well as name one: a sort arrives from a
 * hand-editable URL, and a route, a URL parser and a dropdown each have to say
 * whether they recognise it. Declaring the union separately from that list is
 * how the two drift, so the union is derived from it below.
 *
 * This is the wire's order, not a running order — the dropdown draws the
 * prototype's, which deliberately is not this one.
 */
export const MOVIE_SORTS = [
  'recently-added',
  'a-z',
  'year',
  'highest-rated',
  'unwatched-first',
] as const;

/** One of the orders in {@link MOVIE_SORTS}, and never anything else. */
export type MovieSort = (typeof MOVIE_SORTS)[number];

/**
 * The **Library tabs**: Movies, Series, then Playlists, spelled once. The
 * switch draws them, and the **Start tab** is chosen from them; `LibraryTab` is derived from the list, the
 * `MOVIE_SORTS` precedent.
 */
export const LIBRARY_TABS = ['movies', 'series', 'playlists'] as const;

/** One of the tabs in {@link LIBRARY_TABS}. */
export type LibraryTab = (typeof LIBRARY_TABS)[number];

/**
 * A **Title tab**: a **Library tab** that is a kind of title. What a **Genre
 * page**, a **Row view** and a genre list are chosen by.
 */
export type TitleTab = Exclude<LibraryTab, 'playlists'>;

/**
 * Every **Row view** a **Title tab** can be shown in: **All** (`'all'`) and
 * **By genre** (`'genre'`), each chosen by one of the Genre pill's **View
 * rows**. `RowView` is derived from the list, the `MOVIE_SORTS` precedent.
 */
export const ROW_VIEWS = ['all', 'genre'] as const;

/** One of the views in {@link ROW_VIEWS}. */
export type RowView = (typeof ROW_VIEWS)[number];

/**
 * Every order `listMovies` can be asked for — the wire's five plus
 * `last-watched`, which orders by the resume shelf's stamp: most recently
 * watched first, then every unstamped movie in {@link MOVIE_SORTS}'
 * `recently-added` order exactly.
 *
 * One member wider than {@link MovieSort} on purpose. `last-watched` is a
 * repository order, not a wire one: the Continue Watching row asks the
 * repository for it directly, and nothing else ever names it. Keeping it out of
 * `MOVIE_SORTS` is what stops `?sort=last-watched` from becoming a URL the
 * route answers and the Sort dropdown from growing a sixth option nobody
 * designed — the route validates against the list, so an order absent from it
 * is unreachable from a hand-edited URL by construction.
 */
export type ListSort = MovieSort | 'last-watched';

/**
 * The order the library is in until something asks for another one.
 *
 * Shared because it is the value five different modules have to agree on to
 * stay correct rather than merely consistent: the route applies it when a
 * request omits `sort`, the URL parser falls back to it, and both serializers
 * omit `sort` at it. A URL that named a different default would ask the route
 * for the order it was already going to use — or, worse, stop asking for one
 * it wasn't.
 */
export const DEFAULT_MOVIE_SORT: MovieSort = 'recently-added';

/**
 * A **Rating band**: the **Shown ratings** from `from` up to just below
 * `below`, in **Points**. The top band has no `below` and is `from` alone, a
 * 10 and nothing else. On the wire it is `?rating=from-below`, or `from`
 * alone for the top band (`?rating=4-6` is 2.0 to 2.9 stars). The Rating
 * filter's chips are its whole-star bands (two Points wide) or, under the
 * _Half-star rating filter_, its half-star bands (one Point wide); the
 * **Unrated** are in no band.
 */
export interface RatingBand {
  from: number;
  below?: number;
}

/**
 * A parameterized browse query: one `sort` plus any combination of filters.
 * Every filter narrows the result; omitted filters are no-ops. Filters and sort
 * combine in a single query.
 */
export interface MovieQuery {
  /** Any {@link ListSort} — this is the repository's own vocabulary, not the
   *  wire's, so it is the one shape here that can name `last-watched`. */
  sort: ListSort;
  /** Restrict to movies tagged with this genre name (e.g. `'Action'`). */
  genre?: string;
  /**
   * The **Genre chain**: keep a film whose **Genre order** begins with these
   * names, in order, by rank rather than stored position, so a gap in
   * `position` keeps it. ANDed with the search and sorted as asked, like every
   * filter here. Beside `genre`, never in its place.
   */
  genreChain?: string[];
  /**
   * Keep only titles whose **Shown rating** is in this **Rating band**; the
   * **Unrated** are in none.
   */
  ratingBand?: RatingBand;
  /**
   * Case-insensitive substring match on the title, the synopsis, **or** a genre
   * name — a movie matching on several of those arms still comes back once.
   */
  search?: string;
  /** Keep only favorites. */
  favoritesOnly?: boolean;
  /**
   * Keep only the **Continue Watching row**'s movies: in progress
   * (`resumePositionSeconds > 0` and not watched) and not **Removed from
   * Continue**.
   */
  continueOnly?: boolean;
  /** Keep only movies tagged with no genre at all: the **Other row**'s films. */
  genreLessOnly?: boolean;
  /**
   * Cap how many movies come back, applied after the filters and the sort (SQL
   * `LIMIT`). Omitted means no cap — every matching movie is returned.
   */
  limit?: number;
}

/**
 * The **library query**: the filters and sort the header composes, naming what
 * the family is currently looking at. It is threaded into every section of the
 * home payload, so the top of the screen can never disagree with the rest of
 * it. A subset of {@link MovieQuery} — the per-section additions (`genre` for a
 * row, `continueOnly` for the continue section, and the row `limit`) belong
 * to `getHome`, not to the caller.
 *
 * Named for the library rather than the home screen because it is the whole
 * library it narrows, and because the glossary, the hook (`useLibraryQuery`)
 * and the parser (`parseLibraryQuery`) all already said so. The payload types
 * beside it keep their home names: a home payload really is one screen's,
 * where this is not.
 */
export interface LibraryQuery {
  sort: MovieSort;
  /** @see MovieQuery.search */
  search?: string;
  /** @see MovieQuery.ratingBand */
  ratingBand?: RatingBand;
}

/** A genre plus how many movies are tagged with it — for the home genre rows. */
export interface GenreCount {
  id: string;
  name: string;
  count: number;
}

/**
 * One genre row of the browse home, as `getHome()` builds it and
 * `GET /api/home` returns it: the genre name, its **true total** movie count,
 * and the capped slice of movies the row displays, in the caller's own sort
 * (`count` is therefore ≥ `movies.length`). The frontend maps each `Movie`
 * through `view()` before rendering it as a card.
 */
export interface HomeRow {
  genre: string;
  count: number;
  movies: Movie[];
}

/**
 * The whole browse home in one payload, as `getHome()` builds it and
 * `GET /api/home` returns it — named sections rather than a bare row array, so
 * a new section can join without breaking the ones already there. The keys are
 * declared in the order the screen renders them, but for `continuePlaylists`,
 * whose cards come before `continueWatching`'s in the one row they share.
 *
 * `continueWatching` holds the in-progress movies, most-recently-watched-first
 * and capped at the same limit as a genre row; a movie part-way through appears
 * here **and** in each of its genre rows, since "what am I part-way through"
 * and "what Action do I own" are two different questions. `favorites` holds the
 * favorited ones under the same cap in the caller's own sort, and overlaps the
 * other two sections just as freely — a movie can be part-way through,
 * favorited, and tagged Action, and it appears in all three. The resume queue is
 * the one section with an order of its own; see `createHome` for why. Every
 * section is `[]` for an empty library.
 */
export interface HomePayload {
  continueWatching: Movie[];
  /**
   * The started playlists not **Removed from Continue**, last played first, on
   * top of the row's cap. A search narrows them by name; a **Rating band**
   * leaves them out.
   */
  continuePlaylists: PlaylistContinueEntry[];
  favorites: Movie[];
  rows: HomeRow[];
  /**
   * The **Other row**: every film with no genre, under the same cap and the
   * caller's filters and sort. `null` when no genre-less film is left. Its
   * `genre` is blank; the screen draws the title.
   */
  other: HomeRow | null;
}

/**
 * Movies under the **All** **Row view**, as `getMovieGrid()` builds it and
 * `GET /api/movies` returns it: every film the **Library query** keeps,
 * uncapped and in the caller's sort, genre-less ones included, and the
 * continue section exactly as {@link HomePayload}'s. The **Favorites row** is
 * the screen's to read off `movies`, so it travels in no field of its own.
 */
export interface MovieGridPayload {
  movies: Movie[];
  continueWatching: Movie[];
  /** The started playlists, as {@link HomePayload}'s. */
  continuePlaylists: PlaylistContinueEntry[];
}

/**
 * The genre list `GET /api/genres` answers with — what the Genre dropdown is
 * built from. It has a different lifetime to {@link HomePayload}: fetched once
 * per mount and deliberately unfiltered, so the counts cannot reshuffle under a
 * finger already reaching for them.
 *
 * `total` is a count of **movies**, not the sum of `genres[].count` — a movie
 * tagged twice is still one movie on the shelf, and it includes the untagged
 * ones that earn no genre row at all.
 */
export interface GenreListPayload {
  total: number;
  genres: GenreCount[];
}

/**
 * The **genre pool** `GET /api/genres/pool` answers with — every genre a film
 * may be filed under, in the order migration #1 seeded them, which is the order
 * the **Movie form** draws its chips in.
 *
 * A second read of a different question from {@link GenreListPayload}, and the
 * reason the two carry different names: that one answers what is on the shelves
 * and how much of each, because it draws a Filter dropdown; this one answers
 * what a film *may* be filed under, and it is what makes creating the library's
 * first Documentary possible at all.
 *
 * The entries are plain {@link Genre} records rather than {@link GenreCount}s.
 * Eleven of the twelve could carry a zero, and a number on a chip is a number
 * the form would have to explain.
 */
export interface GenrePoolPayload {
  genres: Genre[];
}

/**
 * The **genre query**: what one {@link GenrePayload} was asked for. A sort, a
 * search and the **Genre chain**'s two picks, where a {@link LibraryQuery} has
 * a genre and a Rating band: the genre travels in the path
 * (`/genre/:name`), because it is which screen this is rather than a filter
 * within it, and there is no Rating band because that screen has no
 * control for one. A filter with no control on screen is a filter the URL
 * could contradict.
 *
 * `second` and `third` are the **Then pills**' picks (design log 80): the
 * page's genre, then `second`, then `third` is the chain a kept title's
 * **Genre order** begins with. They narrow the titles, never the Genre total.
 */
export interface GenreQuery {
  sort: MovieSort;
  /** @see MovieQuery.search */
  search?: string;
  /**
   * The **Second genre**: the genre picked on the first **Then pill**, which
   * narrows the titles to the chain of the page's genre and this one.
   */
  second?: string;
  /**
   * The **Third genre**: the genre picked on the second **Then pill**, which
   * narrows the chain one rank further. Never without a `second`.
   */
  third?: string;
}

/**
 * One genre in full, as `getGenre()` builds it and `GET /api/genre/:name`
 * returns it — the whole screen in one payload, so its heading can never
 * disagree with the grid underneath it.
 *
 * `genre` is the name as it was asked for, so a genre the library does not hold
 * still gives the heading something to print. `movies` is **uncapped**: this
 * screen is what a genre row's "View all" opens, so a cap here would leave
 * movies unreachable by any route in the app.
 *
 * `total` is the genre's **unfiltered** count — the same number "View all 214"
 * already promised on the row, and unchanged by a `search` that narrows
 * `movies`. That is what lets the count line read "12 of 214 titles", and what
 * tells a genre holding nothing apart from a genre whose search found nothing.
 */
export interface GenrePayload {
  genre: string;
  total: number;
  movies: Movie[];
}
