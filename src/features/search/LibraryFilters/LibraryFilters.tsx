import { useNavigate } from 'react-router-dom';

import { FilterDropdown } from '@/components';
import { useLibraryTab } from '@/hooks/useLibraryTab/useLibraryTab';
import { useRowView } from '@/hooks/useRowView/useRowView';
import { allTitlesLabel, genrePath } from '@/utils';

import {
  genreLabel,
  genreOptions,
  type GenreSelection,
} from '../genreOptions/genreOptions';
import { ratingLabel, ratingOptions } from '../ratingOptions/ratingOptions';
import { sortLabel, sortOptions } from '../sortOptions/sortOptions';
import { useGenreList } from '../useGenreList/useGenreList';
import { useLibraryQuery } from '../useLibraryQuery/useLibraryQuery';

/**
 * The header's filter pills — the `headerEnd` slot of `MainLayout`, carrying
 * the Genre, Rating and Sort dropdowns in the prototype's order
 * (`page.LibraryPage.dc.html`). They are one feature component rather than
 * three because the prototype renders them as siblings in the **Header end**,
 * beside Settings, so this returns a fragment and adds no wrapper that would
 * take them out of its row.
 * How that row fits the window is `MainLayout`'s, never this component's.
 *
 * Like the search box, it only ever *writes* the URL and only ever *reads* it
 * back — each pill shows whatever the URL is carrying, whoever put it there,
 * and no pill reads another. Nothing here knows what a body draws for a view.
 *
 * The genre list is the one thing this component loads, and it loads it once
 * per mount rather than per query: the counts describe the whole library, so
 * they must not reshuffle under a finger already reaching for them. It renders
 * before that list arrives — and if it never arrives — with the two **View
 * rows** alone, so a failed list is a quieter dropdown rather than a broken
 * header, and the other pills are untouched by it.
 *
 * The Genre pill also chooses how the tab is browsed (log 73): its value is
 * the URL's genre, else the tab's **Row view**, and it is not drawn while
 * neither is known. A **View row** takes `?genre=` off and saves the tab's
 * view, with no snackbar; a genre opens its **Genre page** (issue #758), as
 * its row's **View all** does, carrying only the **Carried sort** and the tab.
 * It pushes rather than writing `?genre=`, so the home's URL is left as it was
 * and Back returns to it; the view is left alone.
 *
 * The rating pill is the one that wears a ★ instead of a caption: `label` still
 * supplies its accessible name, so hiding the words on screen never leaves it
 * announcing a value with no subject.
 *
 * No pill's vocabulary lives here. Each one is a pure builder from the domain
 * data and the current selection to `FilterOption[]`, in its own folder with
 * its own test, and this component is what puts them side by side.
 */
export function LibraryFilters() {
  const { query, setSort, setGenre, setRating } = useLibraryQuery();
  const navigate = useNavigate();
  const genres = useGenreList();
  const tab = useLibraryTab();
  const allTitles = allTitlesLabel(tab);
  const { rowView, setRowView } = useRowView();

  const selection: GenreSelection | null = query.genre
    ? { genre: query.genre }
    : rowView && { rowView };

  const select = (chosen: GenreSelection) => {
    if ('genre' in chosen) {
      navigate(genrePath(chosen.genre, { sort: query.sort, tab }));
      return;
    }
    setGenre('');
    void setRowView(chosen.rowView);
  };

  return (
    <>
      {selection && (
        <FilterDropdown
          label="Genre"
          value={genreLabel(selection, allTitles)}
          options={genreOptions(genres, selection, allTitles, select)}
        />
      )}
      <FilterDropdown
        label="Minimum rating"
        showLabel={false}
        leadingStar
        value={ratingLabel(query.minRating)}
        options={ratingOptions(query.minRating, setRating)}
      />
      <FilterDropdown
        label="Sort"
        value={sortLabel(query.sort)}
        options={sortOptions(query.sort, setSort)}
        menuWidth={220}
      />
    </>
  );
}
