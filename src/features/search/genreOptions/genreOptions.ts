import type { FilterOption, GenreListPayload, RowView } from '@/types';

/**
 * The **View row** for **By genre**, always the first row drawn. Its words
 * are also the pill's value under that view.
 */
export const ALL_GENRES = 'All Genres';

/**
 * What a pressed row hands back: a genre to open its **Genre page**, or a
 * **Row view** to save. The pill itself only ever holds the Row view.
 */
export type GenreSelection = { genre: string } | { rowView: RowView };

/**
 * The Genre dropdown's rows: the two **View rows**, _All Genres_ (**By
 * genre**) and the tab's _All_ row (**All**), both carrying the library total,
 * then every genre by count descending with an alphabetical tiebreak.
 *
 * The order is the prototype's: the busiest genres are the ones worth
 * reaching first, and the name tiebreak is what makes the list stable enough
 * to learn. The View rows lead whatever the counts are, so an empty or failed
 * genre list still leaves both to press. Their count is the library total the
 * payload carries rather than a sum of the genre counts, which would
 * double-count every title tagged twice.
 *
 * Exactly one row is checked: the View row of the tab's view. A genre is
 * never checked, since picking one leaves the home for its **Genre page**
 * (issue #758). `allTitles` is the tab's _All_ words, from `allTitlesLabel`.
 *
 * Pure: it sorts a copy and never touches the payload it was handed.
 */
export function genreOptions(
  list: GenreListPayload,
  rowView: RowView,
  allTitles: string,
  onSelect: (selection: GenreSelection) => void
): FilterOption[] {
  const byCountThenName = [...list.genres].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name)
  );
  return [
    {
      label: ALL_GENRES,
      count: list.total,
      selected: rowView === 'genre',
      onSelect: () => onSelect({ rowView: 'genre' }),
    },
    {
      label: allTitles,
      count: list.total,
      selected: rowView === 'all',
      onSelect: () => onSelect({ rowView: 'all' }),
    },
    ...byCountThenName.map((entry) => ({
      label: entry.name,
      count: entry.count,
      selected: false,
      onSelect: () => onSelect({ genre: entry.name }),
    })),
  ];
}

/** The Genre pill's value: the View row's words for the tab's view. */
export function genreLabel(rowView: RowView, allTitles: string): string {
  return rowView === 'all' ? allTitles : ALL_GENRES;
}
