import { useParams } from 'react-router-dom';

import { SearchBar } from '@/components';
import { useGenreQuery } from '../useGenreQuery/useGenreQuery';
import { useSettledText } from '@/hooks/useSettledText/useSettledText';
import { Slot } from './GenreSearch.styles';

/**
 * The **Genre header**'s **Search bar**: the `headerStart` slot of
 * `GenreLayout`, on the first line beside the heading, as `LibrarySearch` sits
 * beside `LibraryFilters` on the home (issue 761).
 *
 * It takes no props and reads the URL itself. The genre is the path, so the box
 * can name the shelf it narrows: "Search in Action", not "Search your movies",
 * because the caption is the only thing on screen that says this search is the
 * narrower one. Arriving is a fresh search: the home's term is not in this URL,
 * so the box opens empty and the shelf the parent asked to see whole opens
 * whole.
 *
 * The field follows every keystroke; the URL is written once the typing stops,
 * through `useSettledText`, and only `?q=` is written, so a settling search
 * can't drop the order or a **Then pill**'s pick.
 */
export function GenreSearch() {
  const { name } = useParams<{ name: string }>();
  const { query, setSearch } = useGenreQuery();

  // Decoded by the router, which is what lets a genre with a space in it
  // ("Science Fiction") be named in the caption the way it is written.
  const genre = name ?? '';

  const [text, setText] = useSettledText(query.search ?? '', setSearch);

  return (
    <Slot>
      <SearchBar
        value={text}
        placeholder={`Search in ${genre}`}
        maxWidth={250}
        onChange={setText}
      />
    </Slot>
  );
}
