import { useNavigate } from 'react-router-dom';

import { useHalfStarBands } from '@/App/useHalfStarBands/useHalfStarBands';
import { FilterDropdown } from '@/components';
import { useLibraryTab } from '@/hooks/useLibraryTab/useLibraryTab';
import { useTitleTab } from '@/hooks/useTitleTab/useTitleTab';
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
 * the tab's **Row view**, and it is not drawn while that is unknown. A **View
 * row** saves the tab's view, with no snackbar; a genre opens its **Genre
 * page** (issue #758), as its row's **View all** does, carrying only the
 * **Carried sort** and the tab. It pushes, so the home's URL is left as it
 * was and Back returns to it; the view is left alone. A `?genre=` held from
 * a build that filtered the home is read past (issue #759).
 *
 * The rating pill is the one that wears a star instead of a caption: `label`
 * still supplies its accessible name, so hiding the words on screen never
 * leaves it announcing a value with no subject. It draws the picked chip after
 * its star, "All ratings" included. It waits for the household's
 * **Half-star bands** read, as the Genre pill waits for its Row view, then
 * lists that mode's chips; a band from the other mode in the URL still
 * filters and names itself on the pill.
 *
 * No pill's vocabulary lives here. Each one is a pure builder from the domain
 * data and the current selection to `FilterOption[]`, in its own folder with
 * its own test, and this component is what puts them side by side.
 *
 * The Playlists tab draws none of the three: a playlist has no genre, rating
 * or sort.
 */
export function LibraryFilters() {
  return useLibraryTab() === 'playlists' ? null : <TitleFilters />;
}

/** The three pills, over a **Title tab**. */
function TitleFilters() {
  const { query, setSort, setRatingBand } = useLibraryQuery();
  const rating = ratingLabel(query.ratingBand);
  const navigate = useNavigate();
  const genres = useGenreList();
  const tab = useTitleTab();
  const allTitles = allTitlesLabel(tab);
  const { rowView, setRowView } = useRowView();
  const halfStarBands = useHalfStarBands();

  const select = (chosen: GenreSelection) => {
    if ('genre' in chosen) {
      navigate(genrePath(chosen.genre, { sort: query.sort, tab }));
      return;
    }
    void setRowView(chosen.rowView);
  };

  return (
    <>
      {rowView && (
        <FilterDropdown
          label="Genre"
          value={genreLabel(rowView, allTitles)}
          options={genreOptions(genres, rowView, allTitles, select)}
        />
      )}
      {halfStarBands !== null && (
        <FilterDropdown
          label="Rating"
          showLabel={false}
          leadingStar
          value={rating}
          options={ratingOptions(
            query.ratingBand,
            halfStarBands,
            setRatingBand
          )}
        />
      )}
      <FilterDropdown
        label="Sort"
        value={sortLabel(query.sort)}
        options={sortOptions(query.sort, setSort)}
        menuWidth={220}
      />
    </>
  );
}
