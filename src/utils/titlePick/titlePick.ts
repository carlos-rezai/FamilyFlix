import type { LibraryTitle, LibraryTree, TitlePick } from '@/types';

/** Nothing picked. */
export const NO_PICK: TitlePick = { movieIds: [], seriesIds: [] };

/** Pure: titles → the **Pick** of them, split by table, in their order. */
export const pickOf = (titles: readonly LibraryTitle[]): TitlePick => ({
  movieIds: titles.flatMap((title) =>
    title.kind === 'movie' ? [title.id] : []
  ),
  seriesIds: titles.flatMap((title) =>
    title.kind === 'series' ? [title.id] : []
  ),
});

/** Pure: how many titles a **Pick** names, both tables together. */
export const pickSize = (pick: TitlePick): number =>
  pick.movieIds.length + pick.seriesIds.length;

/** Whether `pick` holds `title`, by its table. */
export const isPicked = (title: LibraryTitle, pick: TitlePick): boolean =>
  (title.kind === 'movie' ? pick.movieIds : pick.seriesIds).includes(title.id);

/**
 * Pure: the Pick after one title's tick is pressed: taken out when it was
 * picked, else put in after the rest.
 */
export function tickTitle(title: LibraryTitle, pick: TitlePick): TitlePick {
  const key = title.kind === 'movie' ? 'movieIds' : 'seriesIds';
  const ids = pick[key];
  return {
    ...pick,
    [key]: ids.includes(title.id)
      ? ids.filter((id) => id !== title.id)
      : [...ids, title.id],
  };
}

/** Pure: the titles the tree holds that `pick` picks, in the tree's order. */
export const pickedTitles = (
  tree: LibraryTree,
  pick: TitlePick
): LibraryTitle[] => tree.titles.filter((title) => isPicked(title, pick));

const isIdList = (list: unknown): list is string[] =>
  Array.isArray(list) &&
  list.every((id) => typeof id === 'string' && id.length > 0);

/**
 * Pure: a **Pick** read off an unknown value, a location's state or a
 * request's body: two lists of non-empty ids, `movieIds` and `seriesIds`,
 * else `null`. Anything beyond the two lists is left behind. Two empty lists
 * are nothing picked; whether that is enough is the reader's to say.
 */
export function parseTitlePick(value: unknown): TitlePick | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { movieIds, seriesIds } = value as Record<string, unknown>;
  return isIdList(movieIds) && isIdList(seriesIds)
    ? { movieIds, seriesIds }
    : null;
}
