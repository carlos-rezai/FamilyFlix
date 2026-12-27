import { useNavigate } from 'react-router-dom';

import { LoadMessage } from '@/components';
import {
  allTitlesLabel,
  episodePlayPath,
  genreLessPath,
  genrePath,
  seriesPath,
} from '@/utils';
import { ContinueRow } from '../../home/ContinueRow/ContinueRow';
import { FavoritesRow } from '../../home/FavoritesRow/FavoritesRow';
import { GenreRow } from '../../home/GenreRow/GenreRow';
import { shelvedFavorites } from '../../home/shelvedFavorites/shelvedFavorites';
import { otherRowTitle } from '../../otherRowTitle/otherRowTitle';
import { EmptyShelves } from '../../EmptyShelves/EmptyShelves';
import { RetryableFailure } from '../../RetryableFailure/RetryableFailure';
import { LibraryGridHeading } from '../../LibraryGridHeading/LibraryGridHeading';
import { useSeriesRows } from '../useSeriesRows/useSeriesRows';

/**
 * Series under **By genre**, `MovieRows`' shape over `GET /api/series/rows`: the
 * episode Continue row, the **Favorites row**, a `GenreRow` per populated
 * series genre in the payload's order with its true count on _View all_, and
 * _Other series_ last, drawn only when the payload holds one. A card opens the
 * **Series page**; _View all_ opens `/genre/:name` or `/genre-less` under
 * `?tab=series`, the **Carried sort** beside the tab. Nothing is drawn until
 * the payload lands; a search or filter that keeps nothing is a no-results
 * face, the search named ahead of the filters, as `SeriesGrid` words them, and
 * a library with no series is its _All series_ heading over `0 series · 0
 * episodes`, or the **Empty home** with no title at all.
 */
export function SeriesRows() {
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
  } = useSeriesRows();
  const navigate = useNavigate();

  if (status === 'loading') {
    return null;
  }

  if (status === 'error') {
    return (
      <RetryableFailure
        title="Couldn’t load your series"
        body="Something went wrong reading your series."
        onRetry={retry}
      />
    );
  }

  const continueRow = (
    <ContinueRow
      playlists={continuePlaylists}
      movies={continueWatching}
      onOpenMovie={(id) => navigate(episodePlayPath(id))}
      onRemove={removeFromContinue}
    />
  );

  // The titles' sections: a started playlist is no title, so its card is drawn
  // above whichever face speaks of them.
  const drawn = [
    rows,
    continueWatching,
    shelvedFavorites(favorites),
    other?.movies ?? [],
  ];
  if (drawn.every((section) => section.length === 0)) {
    if (query.search !== undefined) {
      return (
        <>
          {continueRow}
          <LoadMessage
            title="Nothing here"
            body={`No series match “${query.search}”.`}
          />
        </>
      );
    }
    if (query.ratingBand !== undefined) {
      return (
        <LoadMessage
          title="Nothing here"
          body="No series match these filters. Try a different genre or rating."
        />
      );
    }
    return (
      <EmptyShelves landed={landed} reload={retry}>
        <section>
          {continueRow}
          <LibraryGridHeading
            title={allTitlesLabel('series')}
            count="0 series · 0 episodes"
          />
        </section>
      </EmptyShelves>
    );
  }

  // The tab, and the order the rows are in, spelled by the routes the way the
  // genre page reads them back; the search and the filters stay behind.
  const { sort } = query;
  const openSeries = (id: string) => navigate(seriesPath(id));

  return (
    <>
      {continueRow}
      <FavoritesRow
        movies={favorites}
        onOpenMovie={openSeries}
        onToggleFavorite={toggleFavorite}
      />
      {rows.map((row) => (
        <GenreRow
          key={row.genre}
          row={row}
          onOpenAll={() =>
            navigate(genrePath(row.genre, { sort, tab: 'series' }))
          }
          onOpenMovie={openSeries}
          onToggleFavorite={toggleFavorite}
        />
      ))}
      {other !== null && (
        <GenreRow
          row={{ ...other, genre: otherRowTitle('series') }}
          onOpenAll={() => navigate(genreLessPath({ sort, tab: 'series' }))}
          onOpenMovie={openSeries}
          onToggleFavorite={toggleFavorite}
        />
      )}
    </>
  );
}
