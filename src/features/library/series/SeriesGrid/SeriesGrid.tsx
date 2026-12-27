import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import { LoadMessage } from '@/components';
import type { SeriesHomePayload } from '@/types';
import { allTitlesLabel, episodePlayPath, seriesPath } from '@/utils';
import { fetchSeriesHome } from '@/api/fetchSeriesHome/fetchSeriesHome';
import { saveSeriesFavorite } from '@/api/saveSeriesFavorite/saveSeriesFavorite';
import { LibraryGrid } from '../../LibraryGrid/LibraryGrid';
import { EmptyShelves } from '../../EmptyShelves/EmptyShelves';
import { RetryableFailure } from '../../RetryableFailure/RetryableFailure';
import { ContinueRow } from '../../home/ContinueRow/ContinueRow';
import { FavoritesRow } from '../../home/FavoritesRow/FavoritesRow';
import {
  FAVORITES_LIMIT,
  shelvedFavorites,
} from '../../home/shelvedFavorites/shelvedFavorites';
import { useBrowseLoad } from '@/hooks/useBrowseLoad/useBrowseLoad';
import { useSettledLibraryQuery } from '../../useSettledLibraryQuery/useSettledLibraryQuery';
import { useOptimisticSave } from '../../useOptimisticSave/useOptimisticSave';
import { usePlaylistContinueCards } from '../../usePlaylistContinueCards/usePlaylistContinueCards';
import { withFavoriteInList } from '../../withFavorite/withFavorite';
import { seriesCardView } from '../seriesCardView/seriesCardView';
import { useSeriesContinueRow } from '../useSeriesContinueRow/useSeriesContinueRow';
import { useCardPreferences } from '@/App/useCardPreferences/useCardPreferences';
import { LibraryGridHeading } from '../../LibraryGridHeading/LibraryGridHeading';

/** `N series · M episodes` — the series word invariant, episodes pluralised. */
function seriesCountLabel({ series, episodeCount }: SeriesHomePayload): string {
  const episodes = episodeCount === 1 ? 'episode' : 'episodes';
  return `${series.length} series · ${episodeCount} ${episodes}`;
}

/**
 * Series under **All**, the Series tab's default **Row view** (`SeriesRows`
 * draws **By genre**): a Continue Watching row of **Episode continue cards**,
 * each opening the player on its episode and the row not drawn when nothing
 * is part-watched; the **Favorites row**, the hearted series of what the grid
 * shows, in its order, capped at 15 (log 22 Q9 and Q28, amended); then
 * _All series_, the count line and the uncapped **Library grid** of Poster
 * cards over `GET /api/series`, genre-less series included. A library with
 * no series is the heading and `0 series · 0 episodes`, and nothing else, or
 * the **Empty home** with no title at all. It is one of
 * the library's four bodies, named kind then shape: `MovieRows`, `MovieGrid`,
 * `SeriesGrid` and `SeriesRows`.
 *
 * It reads the header's **Library query** off the URL the way the Movies tab
 * does: the settled string is the load's key, so only a change to the query
 * reloads; a change of **Row view** alone writes nothing to it. A search or
 * filter that keeps nothing is a no-results face, the search named ahead of
 * the filters; a sort alone narrows nothing, so an empty tab under it is
 * still the empty tab. Nothing is drawn until the payload lands. A poster's
 * heart saves the series' favorite through `saveSeriesFavorite`, filled at
 * once and put back if the save is refused, and the shelf follows it, because
 * the shelf is read off the same loaded series rather than held apart. A
 * removal from the Continue row, saved under the series' id, and its reload are
 * {@link useSeriesContinueRow}'s, or {@link usePlaylistContinueCards}' for a
 * playlist's card.
 */
export function SeriesGrid() {
  const navigate = useNavigate();
  const { settled, query } = useSettledLibraryQuery();
  const { status, data, fresh, setData, retry } = useBrowseLoad(
    () => fetchSeriesHome(query),
    settled
  );

  /** Applies a favorite value to the loaded series, leaving the count alone. */
  const applyFavorite = useCallback(
    (id: string, isFavorite: boolean) =>
      setData((current) =>
        current === null
          ? current
          : {
              ...current,
              series: withFavoriteInList(current.series, id, isFavorite),
            }
      ),
    [setData]
  );

  const toggleFavorite = useOptimisticSave(applyFavorite, saveSeriesFavorite);

  // Mapped per render under the Card preferences, so a flip in Settings
  // redraws the loaded cards without reading the tab again.
  const preferences = useCardPreferences();
  const cards = useMemo(
    () =>
      data?.series.map((series) => seriesCardView(series, preferences)) ?? [],
    [data, preferences]
  );
  const favoriteCards = useMemo(
    () => shelvedFavorites(cards).slice(0, FAVORITES_LIMIT),
    [cards]
  );
  const continueRow = useSeriesContinueRow(data?.continueWatching, retry);
  const continuePlaylists = usePlaylistContinueCards(
    data?.continuePlaylists,
    retry
  );

  if (status === 'error') {
    return (
      <RetryableFailure
        title="Couldn’t load your series"
        body="Something went wrong reading your series."
        onRetry={retry}
      />
    );
  }

  if (data === null) {
    return null;
  }

  const row = (
    <ContinueRow
      playlists={continuePlaylists}
      movies={continueRow.cards}
      onOpenMovie={(id) => navigate(episodePlayPath(id))}
      onRemove={continueRow.remove}
    />
  );

  // The message speaks of series: a started playlist's card is drawn above it.
  if (data.series.length === 0 && query.search !== undefined) {
    return (
      <section>
        {row}
        <LoadMessage
          title="Nothing here"
          body={`No series match “${query.search}”.`}
        />
      </section>
    );
  }

  if (data.series.length === 0 && query.ratingBand !== undefined) {
    return (
      <LoadMessage
        title="Nothing here"
        body="No series match these filters. Try a different genre or rating."
      />
    );
  }

  const heading = (
    <LibraryGridHeading
      title={allTitlesLabel('series')}
      count={seriesCountLabel(data)}
    />
  );

  if (data.series.length === 0) {
    return (
      <EmptyShelves landed={fresh ? data : null} reload={retry}>
        <section>
          {row}
          {heading}
        </section>
      </EmptyShelves>
    );
  }

  return (
    <section>
      {row}
      <FavoritesRow
        movies={favoriteCards}
        onOpenMovie={(id) => navigate(seriesPath(id))}
        onToggleFavorite={toggleFavorite}
      />
      {heading}
      <LibraryGrid
        movies={cards}
        onOpenMovie={(id) => navigate(seriesPath(id))}
        onToggleFavorite={toggleFavorite}
      />
    </section>
  );
}
