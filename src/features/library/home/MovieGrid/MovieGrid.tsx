import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import { LoadMessage } from '@/components';
import { allTitlesLabel, moviePath } from '@/utils';
import { fetchMovieGrid } from '@/api/fetchMovieGrid/fetchMovieGrid';
import { saveFavorite } from '@/api/saveFavorite/saveFavorite';
import { useCardPreferences } from '@/App/useCardPreferences/useCardPreferences';
import { LibraryGrid } from '../../LibraryGrid/LibraryGrid';
import { EmptyShelves } from '../../EmptyShelves/EmptyShelves';
import { RetryableFailure } from '../../RetryableFailure/RetryableFailure';
import { SkeletonGrid } from '../../SkeletonGrid/SkeletonGrid';
import { useBrowseLoad } from '@/hooks/useBrowseLoad/useBrowseLoad';
import { useSettledLibraryQuery } from '../../useSettledLibraryQuery/useSettledLibraryQuery';
import { useOptimisticSave } from '../../useOptimisticSave/useOptimisticSave';
import { usePlaylistContinueCards } from '../../usePlaylistContinueCards/usePlaylistContinueCards';
import { withFavoriteInList } from '../../withFavorite/withFavorite';
import { view } from '../../view/view';
import { ContinueRow } from '../ContinueRow/ContinueRow';
import { FavoritesRow } from '../FavoritesRow/FavoritesRow';
import {
  FAVORITES_LIMIT,
  shelvedFavorites,
} from '../shelvedFavorites/shelvedFavorites';
import { useMovieContinueRow } from '../useMovieContinueRow/useMovieContinueRow';
import { LibraryGridHeading } from '../../LibraryGridHeading/LibraryGridHeading';

/** `N movies`, or `1 movie`. */
function movieCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'movie' : 'movies'}`;
}

/**
 * Movies under the **All** **Row view**: `SeriesGrid`'s shape in films over
 * `GET /api/movies`. The Continue row, the **Favorites row** read off the grid
 * (its hearted films, in its order, at most 15), _All movies_, the count line
 * and the **Library grid**. A card opens the film's page; a heart saves through
 * `saveFavorite`, filled at once and put back if refused, and the shelf follows
 * it because it is read off the same loaded movies. A removal from the Continue
 * row, and its reload, are {@link useMovieContinueRow}'s, or
 * {@link usePlaylistContinueCards}' for a playlist's card. A skeleton grid
 * holds the place until the payload lands; a search or filter that keeps
 * nothing is a no-results face, and a library with no film is worded as an
 * empty one, as `MovieRows` has it, or is the **Empty home** with no title at
 * all.
 */
export function MovieGrid() {
  const navigate = useNavigate();
  const { settled, query } = useSettledLibraryQuery();
  const { status, data, fresh, setData, retry } = useBrowseLoad(
    () => fetchMovieGrid(query),
    settled
  );

  /** Applies a favorite value to the loaded movies, leaving the rest alone. */
  const applyFavorite = useCallback(
    (id: string, isFavorite: boolean) =>
      setData((current) =>
        current === null
          ? current
          : {
              ...current,
              movies: withFavoriteInList(current.movies, id, isFavorite),
            }
      ),
    [setData]
  );

  const toggleFavorite = useOptimisticSave(applyFavorite, saveFavorite);

  const preferences = useCardPreferences();
  const cards = useMemo(
    () => data?.movies.map((movie) => view(movie, preferences)) ?? [],
    [data, preferences]
  );
  const favoriteCards = useMemo(
    () => shelvedFavorites(cards).slice(0, FAVORITES_LIMIT),
    [cards]
  );
  const continueRow = useMovieContinueRow(data?.continueWatching, retry);
  const continuePlaylists = usePlaylistContinueCards(
    data?.continuePlaylists,
    retry
  );

  if (status === 'error') {
    return (
      <RetryableFailure
        title="Couldn’t load your library"
        body="Something went wrong reading your movies."
        onRetry={retry}
      />
    );
  }

  if (status === 'loading' || data === null) {
    return <SkeletonGrid label="Loading your library" />;
  }

  const openMovie = (id: string) => navigate(moviePath(id));
  const row = (
    <ContinueRow
      playlists={continuePlaylists}
      movies={continueRow.cards}
      onOpenMovie={openMovie}
      onRemove={continueRow.remove}
    />
  );

  // The messages speak of films: a started playlist's card is drawn above them.
  if (data.movies.length === 0 && query.search !== undefined) {
    return (
      <section>
        {row}
        <LoadMessage
          title="Nothing here"
          body={`No movies match “${query.search}”. Try a different search or genre.`}
        />
      </section>
    );
  }

  if (data.movies.length === 0 && query.ratingBand !== undefined) {
    return (
      <LoadMessage
        title="Nothing here"
        body="No movies match these filters. Try a different genre or rating."
      />
    );
  }

  if (data.movies.length === 0) {
    return (
      <EmptyShelves landed={fresh ? data : null} reload={retry}>
        <section>
          {row}
          <LoadMessage
            title="Your library is empty"
            body="Add a movie to start filling your shelves."
          />
        </section>
      </EmptyShelves>
    );
  }

  return (
    <section>
      {row}
      <FavoritesRow
        movies={favoriteCards}
        onOpenMovie={openMovie}
        onToggleFavorite={toggleFavorite}
      />
      <LibraryGridHeading
        title={allTitlesLabel('movies')}
        count={movieCountLabel(data.movies.length)}
      />
      <LibraryGrid
        movies={cards}
        onOpenMovie={openMovie}
        onToggleFavorite={toggleFavorite}
      />
    </section>
  );
}
