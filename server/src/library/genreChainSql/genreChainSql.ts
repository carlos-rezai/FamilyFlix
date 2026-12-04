/** Which titles a chain fragment is written over: films or series. */
type TitleKind = 'movie' | 'series';

/** What differs between the two kinds: the join table, its id, the alias. */
const OVER: Record<TitleKind, { table: string; id: string; alias: string }> = {
  movie: { table: 'movie_genres', id: 'movie_id', alias: 'm' },
  series: { table: 'series_genres', id: 'series_id', alias: 's' },
};

/**
 * Each title's genres with their **rank**, a fragment builder as
 * `qualityRankSql` is: 0 for the first in its **Genre order**, counted over
 * `position` so a gap in the stored positions never shifts a rank. Its
 * columns are `title_id`, `genre_id`, `name` and `rank`. The **Genre chain**
 * and the **Next genres** of both browses read it.
 */
export function rankedGenresSql(kind: TitleKind): string {
  const { table, id } = OVER[kind];
  return (
    `SELECT tg.${id} AS title_id, g.id AS genre_id, g.name AS name, ` +
    `ROW_NUMBER() OVER (PARTITION BY tg.${id} ORDER BY tg.position) - 1 ` +
    `AS rank FROM ${table} tg JOIN genres g ON g.id = tg.genre_id`
  );
}

/**
 * The **Genre chain**'s clause over the kind's alias (`movies m`, `series
 * s`): one term per name, each keeping the titles filed under it at its rank,
 * so the titles kept begin with the chain in order. Its parameters come back
 * beside it, a name then its rank per term; `''` for an empty chain.
 */
export function genreChainSql(
  kind: TitleKind,
  chain: readonly string[]
): { clause: string; params: unknown[] } {
  const { alias } = OVER[kind];
  const terms = chain.map(
    () =>
      `${alias}.id IN (SELECT r.title_id FROM (${rankedGenresSql(kind)}) r ` +
      'WHERE r.name = ? AND r.rank = ?)'
  );
  return {
    clause: terms.join(' AND '),
    params: chain.flatMap((name, rank) => [name, rank]),
  };
}

/**
 * The genre filter's clause over the kind's alias: the titles filed under
 * `name`. Off, at any place; with **Lead genre only** on, only where it is the
 * **Lead genre**: the **Genre chain** of one, `genreChainSql(kind, [name])`,
 * so the rank term is spelled once (log 81 Q11). Its parameters come back
 * beside it: the name off, the chain's name and rank 0 on.
 */
export function genreMemberSql(
  kind: TitleKind,
  name: string,
  leadGenreOnly: boolean
): { clause: string; params: unknown[] } {
  if (leadGenreOnly) return genreChainSql(kind, [name]);
  const { table, id, alias } = OVER[kind];
  return {
    clause:
      `${alias}.id IN (SELECT tg.${id} FROM ${table} tg ` +
      'JOIN genres g ON g.id = tg.genre_id WHERE g.name = ?)',
    params: [name],
  };
}

/**
 * Every populated genre with how many titles it holds, busiest first, ties A
 * to Z; columns `id`, `name` and `count`. Off, a title counts under each genre
 * it carries; with **Lead genre only** on, under its **Lead genre** alone, so a
 * genre no title leads is absent.
 */
export function genreCountsSql(
  kind: TitleKind,
  leadGenreOnly: boolean
): string {
  const lead = leadGenreOnly ? 'WHERE r.rank = 0 ' : '';
  return (
    'SELECT r.genre_id AS id, r.name AS name, COUNT(*) AS count ' +
    `FROM (${rankedGenresSql(kind)}) r ${lead}` +
    'GROUP BY r.genre_id, r.name ORDER BY COUNT(*) DESC, r.name'
  );
}
