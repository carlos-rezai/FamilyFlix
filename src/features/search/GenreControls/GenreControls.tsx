import { useParams } from 'react-router-dom';

import { FilterDropdown, SearchBar } from '@/components';
import { sortLabel, sortOptions } from '../sortOptions/sortOptions';
import { useGenreQuery } from '../useGenreQuery/useGenreQuery';
import { useNextGenres } from '../useNextGenres/useNextGenres';
import {
  ANY_GENRE,
  nextGenreOptions,
} from '../nextGenreOptions/nextGenreOptions';
import { useSettledText } from '../useSettledText/useSettledText';

/**
 * The genre header's controls — the trailing slot of `GenreLayout`, holding
 * the search box, up to two **Then pills** and the Sort pill in the
 * prototype's order and at its widths (`page.GenrePage.dc.html`).
 *
 * One feature component rather than two because the prototype renders them as
 * siblings of the header's flex row, so this returns a fragment and adds no
 * wrapper that would take them out of it — the same shape as `LibraryFilters`.
 *
 * It takes no props and reads the URL itself, exactly as the home's controls
 * do. The genre is the path, so the box can name the shelf it narrows —
 * "Search in Action", not "Search your movies", because the caption is the only
 * thing on screen that says this search is the narrower one. Arriving is a
 * fresh search: the home's term is not in this URL, so the box opens empty and
 * the shelf the parent asked to see whole opens whole.
 *
 * The Sort pill offers the same five orders as the home. A genre is a different
 * shelf, not a different vocabulary, so nothing is renamed on the way in and
 * `sortOptions` is shared rather than copied. There is no Genre pill, because
 * the genre is the screen, and no rating pill, because this screen has no
 * rating filter to write a cut-off from.
 *
 * Each control writes its own parameter through `useGenreQuery` and reads back
 * only what the URL is carrying, so choosing an order can't drop a search and a
 * settling search can't drop the order.
 *
 * Between the two sits the first **Then pill** (design log 80), drawn once its
 * read of the **Next genres** lands and only with something to offer: _Any_,
 * then the genres the Genre's titles carry next. A pick writes `?second=`.
 * After it, the second **Then pill**, drawn only with a second picked and the
 * third rank's genres to offer; its pick writes `?third=`. A read that
 * failed draws its pill only with its pick in the URL, offering _Any_ alone.
 */
export function GenreControls() {
  const { name } = useParams<{ name: string }>();
  const { query, setSearch, setSort, setSecond, setThird } = useGenreQuery();

  // Decoded by the router, which is what lets a genre with a space in it
  // ("Science Fiction") be named in the caption the way it is written.
  const genre = name ?? '';

  const [text, setText] = useSettledText(query.search ?? '', setSearch);
  // The Other page has no Genre to read after, so it asks nothing.
  const next = useNextGenres(genre === '' ? null : [genre]);
  // A failed read still draws the pill when its pick is in the URL, showing
  // the pick with Any alone, so the pick can always be taken off.
  const showThen =
    next.landed &&
    (next.list.genres.length > 0 ||
      (next.failed && query.second !== undefined));
  // Without a second picked the third is never read.
  const third = useNextGenres(
    genre === '' || query.second === undefined ? null : [genre, query.second]
  );
  const showThird =
    showThen &&
    third.landed &&
    (third.list.genres.length > 0 ||
      (third.failed && query.third !== undefined));

  return (
    <>
      <SearchBar
        value={text}
        placeholder={`Search in ${genre}`}
        maxWidth={250}
        onChange={setText}
      />
      {showThen && (
        <FilterDropdown
          label="Then"
          value={query.second ?? ANY_GENRE}
          options={nextGenreOptions(next.list, query.second, setSecond)}
          menuWidth={220}
        />
      )}
      {showThird && (
        <FilterDropdown
          label="Then"
          value={query.third ?? ANY_GENRE}
          options={nextGenreOptions(third.list, query.third, setThird)}
          menuWidth={220}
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
