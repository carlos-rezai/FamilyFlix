import { useParams } from 'react-router-dom';

import { FilterDropdown } from '@/components';
import { sortLabel, sortOptions } from '../sortOptions/sortOptions';
import { useGenreQuery } from '../useGenreQuery/useGenreQuery';
import { useNextGenres } from '../useNextGenres/useNextGenres';
import { ThenPill, thenPillDrawn } from '../ThenPill/ThenPill';

/**
 * The genre header's trailing controls: the `headerEnd` slot of `GenreLayout`,
 * the **Genre header end**, holding up to two **Then pills** and the Sort pill
 * in the prototype's order and at its widths (`page.GenrePage.dc.html`). The
 * search is `GenreSearch`'s, in the start slot (issue 761).
 *
 * It returns a fragment and adds no wrapper: the layout's end box is what holds
 * the controls together as one unit, the same shape as `LibraryFilters`.
 *
 * It takes no props and reads the URL itself, exactly as the home's controls
 * do. The Sort pill offers the same five orders as the home. A genre is a
 * different shelf, not a different vocabulary, so nothing is renamed on the way
 * in and `sortOptions` is shared rather than copied. There is no Genre pill,
 * because the genre is the screen, and no rating pill, because this screen has
 * no rating filter to write a cut-off from.
 *
 * Each control writes its own parameter through `useGenreQuery` and reads back
 * only what the URL is carrying, so choosing an order can't drop a search or a
 * pick.
 *
 * Before the Sort pill sits the first **Then pill** (design log 80), drawn once
 * its read of the **Next genres** lands and only with something to offer:
 * _Any_, then the genres the Genre's titles carry next. A pick writes
 * `?second=`. After it, the second **Then pill**, drawn only with a second
 * picked and the third rank's genres to offer; its pick writes `?third=`. Each
 * is a `ThenPill`, which owns when it is drawn, a failed read included. The
 * first is captioned with the Genre and _with_ (`Horror with`), the second
 * _and_, so the header reads as one phrase (issue #760).
 */
export function GenreControls() {
  const { name } = useParams<{ name: string }>();
  const { query, setSort, setSecond, setThird } = useGenreQuery();

  // Decoded by the router, so a genre with a space in it is captioned as written.
  const genre = name ?? '';

  // The Other page has no Genre to read after, so it asks nothing.
  const next = useNextGenres(genre === '' ? null : [genre]);
  // Without a second picked the third is never read.
  const third = useNextGenres(
    genre === '' || query.second === undefined ? null : [genre, query.second]
  );

  return (
    <>
      <ThenPill
        caption={`${genre} with`}
        read={next}
        picked={query.second}
        onPick={setSecond}
      />
      {/* The second follows the first: never drawn while the first is not. */}
      {thenPillDrawn(next, query.second) && (
        <ThenPill
          caption="and"
          read={third}
          picked={query.third}
          onPick={setThird}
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
