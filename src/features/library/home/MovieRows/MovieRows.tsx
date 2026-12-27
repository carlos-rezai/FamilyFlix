import { useNavigate } from 'react-router-dom';

import { LoadMessage } from '@/components';
import { genreLessPath, genrePath, moviePath, range } from '@/utils';
import { otherRowTitle } from '../../otherRowTitle/otherRowTitle';
import { ContinueRow } from '../ContinueRow/ContinueRow';
import { FavoritesRow } from '../FavoritesRow/FavoritesRow';
import { GenreRow } from '../GenreRow/GenreRow';
import { EmptyShelves } from '../../EmptyShelves/EmptyShelves';
import { RetryableFailure } from '../../RetryableFailure/RetryableFailure';
import { shelvedFavorites } from '../shelvedFavorites/shelvedFavorites';
import { useMovieRows } from '../useMovieRows/useMovieRows';
import {
  SkeletonSection,
  SkeletonHeader,
  SkeletonTitle,
  SkeletonViewAll,
  SkeletonStrip,
  SkeletonCard,
} from './MovieRows.styles';

/** Enough placeholder rows and cards to fill the fold while the library loads. */
const SKELETON_ROWS = 3;
const SKELETON_CARDS = 6;

function LoadingRows() {
  return (
    <div role="status" aria-label="Loading your library">
      {range(SKELETON_ROWS).map((row) => (
        <SkeletonSection key={row} aria-hidden="true">
          <SkeletonHeader>
            <SkeletonTitle />
            <SkeletonViewAll />
          </SkeletonHeader>
          <SkeletonStrip>
            {range(SKELETON_CARDS).map((card) => (
              <SkeletonCard key={card} />
            ))}
          </SkeletonStrip>
        </SkeletonSection>
      ))}
    </div>
  );
}

/**
 * The body of the browse home: what the family is part-way through, then what
 * they have starred, then every populated genre as its own row, and last the
 * **Other row**, _Other movies_, holding every film with no genre, so a folder
 * scanned with no details still shows. Every section comes from the one
 * request, so the screen paints at once. Owns every result state: skeleton
 * rows, a retryable failure, and the three ways of coming back with nothing.
 *
 * Those three are deliberately worded apart. "Your library is empty" is a shelf
 * with no film on it, or the **Empty home** with no title of either kind,
 * which `EmptyShelves` tells apart; a search that matched nothing is a working library and a
 * term that missed, so it says so plainly and quotes the term back — the only
 * way to spot a typo in it. A filter that matched nothing with the box empty
 * has no term worth quoting — a rating cut-off — and the
 * prototype's single string would render a pair of empty quotes there, so it
 * names the filters instead. The typed term wins whenever there is one: a typo
 * in it is the likeliest reason for the miss.
 *
 * Which filters it names come from the settled query the rows were loaded for,
 * handed over by the hook. That is the same value the request was built from,
 * so the message can never name a filter the request ignored — and the query
 * still lives in the URL, so nothing here is imported from the search feature.
 */
export function MovieRows() {
  const {
    status,
    query,
    landed,
    rows,
    continueWatching,
    continuePlaylists,
    favorites,
    other,
    retry,
    toggleFavorite,
    removeFromContinue,
  } = useMovieRows();
  const navigate = useNavigate();
  // A settled query holds a filter or holds nothing; there is no empty one to
  // tell apart, because the parser already dropped those.
  const { search, ratingBand } = query;

  if (status === 'loading') {
    return <LoadingRows />;
  }

  if (status === 'error') {
    return (
      <RetryableFailure
        title="Couldn’t load your library"
        body="Something went wrong reading your movies."
        onRetry={retry}
      />
    );
  }

  const openMovie = (id: string) => navigate(moviePath(id));
  const continueRow = (
    <ContinueRow
      playlists={continuePlaylists}
      movies={continueWatching}
      onOpenMovie={openMovie}
      onRemove={removeFromContinue}
    />
  );

  // Every section, as the cards it actually draws: one list, in the order the
  // screen draws them, rather than a term per section in a growing chain.
  //
  // What a section **renders** is the test, not what it holds. Two of these
  // make those identical, because they draw a card per movie they were given.
  // The shelf does not: it draws `shelvedFavorites` of its section, and the
  // hook leaves an un-hearted movie in that section on purpose. Reading the raw
  // length there once read a populated library off a shelf with nothing on it,
  // skipped all three messages, and left the screen blank (74). Any future
  // section rendering a derived view of its data joins the same rule.
  //
  // A started playlist is no title, so it is not one of them: its card is drawn
  // above whichever message speaks of the titles.
  const drawn = [
    rows,
    continueWatching,
    shelvedFavorites(favorites),
    other?.movies ?? [],
  ];

  // An untagged movie earns no genre row but lands in the Other row, so a
  // library of only genre-less films is not an empty one, and neither is a
  // search that matched only those. There is no action here: an empty library
  // has nothing to retry.
  if (drawn.every((section) => section.length === 0)) {
    if (search !== undefined) {
      return (
        <>
          {continueRow}
          <LoadMessage
            title="Nothing here"
            body={`No movies match “${search}”. Try a different search or genre.`}
          />
        </>
      );
    }

    if (ratingBand !== undefined) {
      return (
        <LoadMessage
          title="Nothing here"
          body="No movies match these filters. Try a different genre or rating."
        />
      );
    }

    return (
      <EmptyShelves landed={landed} reload={retry}>
        {continueRow}
        <LoadMessage
          title="Your library is empty"
          body="Add a movie to start filling your shelves."
        />
      </EmptyShelves>
    );
  }

  // The order the rows are actually in, carried to the genre page by
  // `genrePath`, which spells it the way that page reads it back. It comes from
  // the settled query rather than the raw URL, so a stale or hand-edited
  // `?sort=` the parser dropped carries nothing. Neither the search text nor
  // the home's filters travel: a narrower search starts fresh in the header's
  // own empty box, and a rating is a filter that screen has no control to show.
  const { sort } = query;

  return (
    <>
      {continueRow}
      <FavoritesRow
        movies={favorites}
        onOpenMovie={openMovie}
        onToggleFavorite={toggleFavorite}
      />
      {rows.map((row) => (
        <GenreRow
          key={row.genre}
          row={row}
          onOpenAll={() =>
            navigate(genrePath(row.genre, { sort, tab: 'movies' }))
          }
          onOpenMovie={openMovie}
          onToggleFavorite={toggleFavorite}
        />
      ))}
      {/* The payload names no genre for the Other row: the title is ours. */}
      {other !== null && (
        <GenreRow
          row={{ ...other, genre: otherRowTitle('movies') }}
          onOpenAll={() => navigate(genreLessPath({ tab: 'movies' }))}
          onOpenMovie={openMovie}
          onToggleFavorite={toggleFavorite}
        />
      )}
    </>
  );
}
