import type { FilterOption, GenreListPayload } from '@/types';

/** The **Then pill**'s first row, and its value while nothing is picked. */
export const ANY_GENRE = 'Any';

/**
 * A **Then pill**'s rows: _Any_ with the chain's total, then the **Next
 * genres** with their counts, busiest first then A to Z, `genreOptions`'
 * order. Exactly one row is checked: the picked genre's, else _Any_. _Any_
 * picks the empty string, which takes the pick off.
 *
 * Pure: it sorts a copy and never touches the payload it was handed.
 */
export function nextGenreOptions(
  list: GenreListPayload,
  picked: string | undefined,
  onPick: (genre: string) => void
): FilterOption[] {
  const byCountThenName = [...list.genres].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name)
  );

  return [
    {
      label: ANY_GENRE,
      count: list.total,
      selected: picked === undefined,
      onSelect: () => onPick(''),
    },
    ...byCountThenName.map((entry) => ({
      label: entry.name,
      count: entry.count,
      selected: entry.name === picked,
      onSelect: () => onPick(entry.name),
    })),
  ];
}
