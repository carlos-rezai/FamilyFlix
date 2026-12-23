import type { SqliteDatabase } from '../../db';
import {
  type Genre,
  type GenreCount,
  type GenreListPayload,
  type ListSort,
  type Movie,
  type MovieQuery,
  type RatingBand,
} from '@/types';
import type { MovieReader, MovieRow } from '../read/read';
import {
  genreChainSql,
  genreCountsSql,
  genreMemberSql,
  rankedGenresSql,
} from '../genreChainSql/genreChainSql';

/**
 * "Started but not finished": the rule the Continue Watching row starts from,
 * written once and read twice below: with {@link NOT_REMOVED} it narrows the
 * row set for `continueOnly`, and it is the middle rank of `unwatched-first`.
 *
 * Its TypeScript twin is `deriveStatus` in `utils/watchState/`. Same rule, two
 * languages, two jobs: this one decides which rows the database returns, that
 * one derives a display status from a row already in hand. They stay separate
 * on purpose: merging them would put SQL text and TypeScript branching in one
 * module, so this cross-reference is what makes each findable from the other.
 */
const IN_PROGRESS = 'm.watched = 0 AND m.resume_position_seconds > 0';

/**
 * Not **Removed from Continue**: never removed, or watched since. The
 * Continue Watching row's clause and not In-progress's, so a removed film reads
 * as In-progress everywhere else. A `NULL` Last watched at is later than
 * nothing, so a film never watched here stays out until its first Watch tick.
 */
const NOT_REMOVED =
  '(m.continue_removed_at IS NULL OR m.last_watched_at > m.continue_removed_at)';

/** A film filed under no genre: the **Other row**'s clause. */
const GENRE_LESS = 'm.id NOT IN (SELECT mg.movie_id FROM movie_genres mg)';

/** `recently-added`'s body, named because `last-watched` ends with it. */
const RECENTLY_ADDED = 'm.created_at DESC, m.id';

/**
 * The **Shown rating** over a table alias, spelled once: the household Rating,
 * else, while **TMDB ratings** is on, the TMDB score unrounded (**Precise
 * ratings**). Off, the Rating alone. The movie and series browses both read it.
 */
export function shownRatingSql(alias: string, tmdbRatings: boolean): string {
  return tmdbRatings
    ? `COALESCE(${alias}.rating, ${alias}.tmdb_score)`
    : `${alias}.rating`;
}

/**
 * A **Rating band**'s term over the {@link shownRatingSql} it reads, the
 * movie and series browses alike: `shown >= from` and, with a `below`,
 * `AND shown < below`. The top band is `from` alone. An **Unrated** title's
 * `NULL` passes no comparison, so it is in no band. Half-point edges are
 * exact in binary and TMDB scores are stored to one decimal, so no
 * tolerance: a 5.9 is in `4-6`, a 6.0 in `6-8`.
 */
export function ratingBandSql(
  shown: string,
  band: RatingBand
): { clause: string; params: number[] } {
  return band.below === undefined
    ? { clause: `${shown} >= ?`, params: [band.from] }
    : {
        clause: `(${shown} >= ? AND ${shown} < ?)`,
        params: [band.from, band.below],
      };
}

/**
 * _Highest rated_'s `ORDER BY` body over a table alias, beside the
 * {@link shownRatingSql} it orders by: the unrated last, then the Shown rating
 * highest first, then the title without case. The movie and series browses
 * both read it.
 */
export function highestRatedSql(alias: string, tmdbRatings: boolean): string {
  const shown = shownRatingSql(alias, tmdbRatings);
  return `${shown} IS NULL, ${shown} DESC, ${alias}.title COLLATE NOCASE`;
}

/**
 * Each {@link ListSort} mapped to its `ORDER BY` body (over the `movies m`
 * alias). `null` year/rating/stamp sort last via the `IS NULL` leading key; the
 * `unwatched-first` rank groups unwatched (0) → in-progress (1) → watched (2),
 * with a case-insensitive title tiebreak inside every group.
 *
 * Every body but `highest-rated`'s, which reads the **Shown rating** under the
 * preference and so is filled in per query by {@link orderBy}. The full table
 * is checked there, typed over `ListSort` rather than `MovieSort` — one entry
 * wider than the wire's vocabulary — so the compiler is what demands every
 * body exists.
 */
const ORDER_BY: Record<Exclude<ListSort, 'highest-rated'>, string> = {
  'recently-added': RECENTLY_ADDED,
  'a-z': 'm.title COLLATE NOCASE ASC',
  year: 'm.year IS NULL, m.year DESC, m.title COLLATE NOCASE',
  'unwatched-first':
    `CASE WHEN m.watched = 1 THEN 2 WHEN ${IN_PROGRESS} THEN 1 ELSE 0 END, ` +
    'm.title COLLATE NOCASE',
  // Never watched is not "watched at the dawn of time" — an unstamped movie is
  // not in the queue at all, so the `IS NULL` leading key sinks it below a film
  // last touched years ago rather than letting a NULL win the DESC.
  //
  // The tail is `recently-added`'s body itself, not a copy of it: with nothing
  // stamped this order *is* that one, down to the id tiebreak, and composing it
  // is what keeps that true when someone edits `recently-added`.
  'last-watched': `m.last_watched_at IS NULL, m.last_watched_at DESC, ${RECENTLY_ADDED}`,
};

/** {@link ORDER_BY} with `highest-rated` filled in under the preference. */
function orderBy(sort: ListSort, tmdbRatings: boolean): string {
  const bodies: Record<ListSort, string> = {
    ...ORDER_BY,
    'highest-rated': highestRatedSql('m', tmdbRatings),
  };
  return bodies[sort];
}

/**
 * Pure {@link MovieQuery} → parameterized SQL builder. Each present filter adds
 * one `AND`-joined `WHERE` term and its bound parameter(s); omitted filters are
 * no-ops. The genre filter matches via a subquery so the row set stays one row
 * per movie regardless of how many genres it carries. An optional `limit` caps
 * the result with a trailing `LIMIT ?`, so the cap lands after the filters and
 * the sort.
 *
 * The `WHERE` clause and its parameters come back separately from the full
 * statement: the assembly pass re-runs the filter as a subquery and must not be
 * handed the trailing `LIMIT` placeholder.
 */
function buildListQuery(
  query: MovieQuery,
  tmdbRatings: boolean,
  leadGenreOnly: boolean
): {
  sql: string;
  params: unknown[];
  whereClause: string;
  whereParams: unknown[];
} {
  const where: string[] = [];
  const whereParams: unknown[] = [];
  const shownRating = shownRatingSql('m', tmdbRatings);

  if (query.genre !== undefined) {
    const member = genreMemberSql('movie', query.genre, leadGenreOnly);
    where.push(member.clause);
    whereParams.push(...member.params);
  }
  if (query.genreChain !== undefined && query.genreChain.length > 0) {
    const chain = genreChainSql('movie', query.genreChain);
    where.push(chain.clause);
    whereParams.push(...chain.params);
  }
  if (query.ratingBand !== undefined) {
    const band = ratingBandSql(shownRating, query.ratingBand);
    where.push(band.clause);
    whereParams.push(...band.params);
  }
  if (query.search !== undefined) {
    // Title OR synopsis OR genre name, so a half-remembered plot fragment or a
    // genre typed into the box both find the film. The genre arm reuses the
    // genre filter's subquery shape rather than joining, so a movie matching on
    // several arms — or on several genres — still yields exactly one row.
    where.push(
      '(m.title LIKE ? OR m.synopsis LIKE ? OR m.id IN (' +
        'SELECT mg.movie_id FROM movie_genres mg ' +
        'JOIN genres g ON g.id = mg.genre_id WHERE g.name LIKE ?))'
    );
    const pattern = `%${query.search}%`;
    whereParams.push(pattern, pattern, pattern);
  }
  if (query.favoritesOnly) {
    where.push('m.is_favorite = 1');
  }
  if (query.continueOnly) {
    where.push(IN_PROGRESS, NOT_REMOVED);
  }
  if (query.genreLessOnly) {
    where.push(GENRE_LESS);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const limitClause = query.limit === undefined ? '' : ' LIMIT ?';
  const sql = `SELECT m.* FROM movies m ${whereClause} ORDER BY ${orderBy(query.sort, tmdbRatings)}${limitClause}`;
  const params =
    query.limit === undefined ? whereParams : [...whereParams, query.limit];

  return { sql, params, whereClause, whereParams };
}

/** The read-only browse slice of the repository: the parameterized `listMovies`
 *  query, the `searchMovies` shorthand over it, the home-screen genre rows, and
 *  the library's movie and genre-less counts. */
export interface Browse {
  listMovies(query: MovieQuery): Movie[];
  searchMovies(text: string): Movie[];
  listGenres(): GenreCount[];
  listNextGenres(chain: string[]): GenreListPayload;
  listGenrePool(): Genre[];
  countMovies(): number;
  countGenreLess(): number;
}

/**
 * @param tmdbRatings the **TMDB ratings** preference, asked on every query so a
 *   flip is read by the next request without a restart.
 * @param leadGenreOnly the **Lead genre only** preference, asked the same way:
 *   on, the genre filter and the genre counts read a film's first genre alone.
 */
export function createBrowse(
  db: SqliteDatabase,
  reader: MovieReader,
  tmdbRatings: () => boolean,
  leadGenreOnly: () => boolean
): Browse {
  const selectGenreCounts = {
    off: db.prepare(genreCountsSql('movie', false)),
    on: db.prepare(genreCountsSql('movie', true)),
  };

  const selectGenrePool = db.prepare(
    'SELECT g.id AS id, g.name AS name FROM genres g ORDER BY g.rowid'
  );

  const selectMovieCount = db.prepare('SELECT COUNT(*) AS count FROM movies');

  const selectGenreLessCount = db.prepare(
    `SELECT COUNT(*) AS count FROM movies m WHERE ${GENRE_LESS}`
  );

  function listMovies(query: MovieQuery): Movie[] {
    const { sql, params, whereClause, whereParams } = buildListQuery(
      query,
      tmdbRatings(),
      leadGenreOnly()
    );
    const rows = db.prepare(sql).all(...params) as MovieRow[];
    return reader.assembleMany(rows, whereClause, whereParams);
  }

  /** Case-insensitive substring match on title, synopsis, or genre name, A–Z —
   *  exactly a `listMovies` call with the `search` filter, and nothing more. */
  function searchMovies(text: string): Movie[] {
    return listMovies({ sort: 'a-z', search: text });
  }

  /**
   * Every populated genre and how many movies it holds, busiest first, ties
   * broken by name — the order the prototype draws both the home's genre rows
   * (`FamilyFlix.dc.html:328`) and the Genre dropdown above them (`:409`) in.
   *
   * The count order is the point: the genres worth reaching first are the ones
   * with the most behind them. The name tiebreak is what makes the list stable
   * enough to learn, so two equal genres cannot swap places between visits.
   *
   * Both surfaces read this one list rather than sorting their own copies, so
   * the header can never rank the genres differently from the body underneath
   * it. A genre with no movies never survives the join, so it never appears.
   *
   * Counted by **Genre membership**: under **Lead genre only** a film counts
   * for its **Lead genre** alone, so a genre no film leads drops out and the
   * counts sum to the films with a genre. Off, a film counts once per genre it
   * carries.
   */
  function listGenres(): GenreCount[] {
    const statement = leadGenreOnly()
      ? selectGenreCounts.on
      : selectGenreCounts.off;
    return statement.all() as GenreCount[];
  }

  /**
   * The **Next genres** after a **Genre chain**: among the films the chain
   * keeps, the genre at the next rank of each, counted, busiest first then A
   * to Z. `total` is how many films the chain keeps, a film with nothing at
   * the next rank included. A chain no title begins with is `0` and `[]`.
   */
  function listNextGenres(chain: string[]): GenreListPayload {
    const { clause, params } = genreChainSql('movie', chain);
    const inChain = clause === '' ? '' : `WHERE ${clause}`;
    const { total } = db
      .prepare(`SELECT COUNT(*) AS total FROM movies m ${inChain}`)
      .get(...params) as { total: number };
    const genres = db
      .prepare(
        `SELECT r.genre_id AS id, r.name AS name, COUNT(*) AS count ` +
          `FROM (${rankedGenresSql('movie')}) r WHERE r.rank = ? ` +
          `AND r.title_id IN (SELECT m.id FROM movies m ${inChain}) ` +
          'GROUP BY r.genre_id, r.name ORDER BY COUNT(*) DESC, r.name'
      )
      .all(chain.length, ...params) as GenreCount[];
    return { total, genres };
  }

  /**
   * Every genre a film may be filed under — the whole seeded vocabulary, in the
   * order migration #1 wrote it, which is the order the **Movie form** draws its
   * chips in.
   *
   * A second read of a different question from {@link listGenres}, and it is
   * meant to disagree with it: that one joins `movie_genres` and so reports only
   * *populated* genres, busiest first, because it draws a Filter dropdown. This
   * one never joins, so Documentary is offerable before a Documentary row
   * exists — which is the only way the first one is ever made.
   *
   * `rowid` is the migration's own insert order, and the seed is the only thing
   * that ever writes this table. Ordering by name would be alphabetical and
   * ordering by count would reshuffle the chips as the library filled up, under
   * a finger already reaching for one.
   */
  function listGenrePool(): Genre[] {
    return selectGenrePool.all() as Genre[];
  }

  /**
   * How many movies the library holds — the "All Genres" tally. Its own query
   * rather than a sum of {@link listGenres}: that sum counts a movie once per
   * genre it carries and misses an untagged one entirely, and this is a count
   * of what is on the shelf.
   */
  function countMovies(): number {
    return (selectMovieCount.get() as { count: number }).count;
  }

  /**
   * How many films the library holds under no genre: the **Other row**'s
   * count and its _View all_ page's total, unfiltered as a genre row's count
   * is. The clause is `listMovies`' `genreLessOnly`.
   */
  function countGenreLess(): number {
    return (selectGenreLessCount.get() as { count: number }).count;
  }

  return {
    listMovies,
    searchMovies,
    listGenres,
    listNextGenres,
    listGenrePool,
    countMovies,
    countGenreLess,
  };
}
