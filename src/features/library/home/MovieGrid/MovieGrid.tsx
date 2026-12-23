import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import { LoadMessage } from '@/components';
import { allTitlesLabel, moviePath } from '@/utils';
import { saveFavorite } from '@/api/saveFavorite/saveFavorite';
import { useCardPreferences } from '@/App/useCardPreferences/useCardPreferences';
import { fetchMovieGrid, saveContinueRemoved } from '../../api/api';
import { LibraryGrid } from '../../LibraryGrid/LibraryGrid';
import { RetryableFailure } from '../../RetryableFailure/RetryableFailure';
import { SkeletonGrid } from '../../SkeletonGrid/SkeletonGrid';
import { useBrowseLoad } from '../../useBrowseLoad/useBrowseLoad';
import { useContinueRemoval } from '../../useContinueRemoval/useContinueRemoval';
import { useSettledLibraryQuery } from '../../useSettledLibraryQuery/useSettledLibraryQuery';
import { useOptimisticSave } from '../../useOptimisticSave/useOptimisticSave';
import { withFavoriteInList } from '../../withFavorite/withFavorite';
import { view } from '../../view/view';
import { ContinueRow } from '../ContinueRow/ContinueRow';
import { continueView } from '../continueView/continueView';
import { FavoritesRow } from '../FavoritesRow/FavoritesRow';
import {
  FAVORITES_LIMIT,
  shelvedFavorites,
} from '../shelvedFavorites/shelvedFavorites';
import { LibraryGridHeading } from '../../LibraryGridHeading/LibraryGridHeading';

/** `N movies`, or `1 movie`. */
function movieCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'movie' : 'movies'}`;
}

/** A film's Continue card carries the film's own id. */
const ownId = (cardId: string) => cardId;

/**
 * Movies under the **All** **Row view**: `SeriesGrid`'s shape in films over
 * `GET /api/movies`. The Continue row, the **Favorites row** read off the grid
 * (its hearted films, in its order, at most 15), _All movies_, the count line
 * and the **Library grid**. A card opens the film's page; a heart saves through
 * `saveFavorite`, filled at once and put back if refused, and the shelf follows
 * it because it is read off the same loaded movies. A removal from the Continue
 * row, and its reload, are {@link useContinueRemoval}'s. A skeleton grid holds the
 * place until the payload lands; a search or filter that keeps nothing is a
 * no-results face, and an empty library is worded as one, as `MovieRows` has it.
 */
export function MovieGrid() {
  const navigate = useNavigate();
  const { settled, query } = useSettledLibraryQuery();
  const { status, data, setData, retry } = useBrowseLoad(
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
  const continueCards = useMemo(
    () => data?.continueWatching.map(continueView) ?? [],
    [data]
  );
  const continueRemoval = useContinueRemoval({
    cards: continueCards,
    titleIdOf: ownId,
    save: saveContinueRemoved,
    reload: retry,
  });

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

  if (data.movies.length === 0 && query.search !== undefined) {
    return (
      <LoadMessage
        title="Nothing here"
        body={`No movies match “${query.search}”. Try a different search or genre.`}
      />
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
      <LoadMessage
        title="Your library is empty"
        body="Add a movie to start filling your shelves."
      />
    );
  }

  const openMovie = (id: string) => navigate(moviePath(id));

  return (
    <section>
      <ContinueRow
        movies={continueRemoval.cards}
        onOpenMovie={openMovie}
        onRemove={continueRemoval.remove}
      />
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
