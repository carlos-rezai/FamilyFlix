import { useMemo } from 'react';

import type {
  CardPreferences,
  ContinueCardMovie,
  GenreRowModel,
  LibraryQuery,
  PosterCardMovie,
  SeriesRow,
  SeriesRowsPayload,
} from '@/types';
import { saveSeriesFavorite } from '@/api/saveSeriesFavorite/saveSeriesFavorite';
import { useCardPreferences } from '@/App/useCardPreferences/useCardPreferences';
import { fetchSeriesRows } from '../../api/api';
import type { ContinueCarouselItem } from '../../CardCarousel/CardCarousel';
import { usePlaylistContinueCards } from '../../usePlaylistContinueCards/usePlaylistContinueCards';
import { useRowsLoad } from '../../useRowsLoad/useRowsLoad';
import {
  withFavoriteInList,
  withShelved,
} from '../../withFavorite/withFavorite';
import { useSettledLibraryQuery } from '../../useSettledLibraryQuery/useSettledLibraryQuery';
import { seriesCardView } from '../seriesCardView/seriesCardView';
import { useSeriesContinueRow } from '../useSeriesContinueRow/useSeriesContinueRow';

/** What the screen holds before a load has succeeded. */
const NO_PAYLOAD: SeriesRowsPayload = {
  rows: [],
  other: null,
  favorites: [],
  continueWatching: [],
  continuePlaylists: [],
};

/** A series row as the `GenreRow` an unchanged genre row draws. */
function toRow(row: SeriesRow, preferences: CardPreferences): GenreRowModel {
  return {
    genre: row.genre,
    count: row.count,
    movies: row.series.map((series) => seriesCardView(series, preferences)),
  };
}

/**
 * The payload with one series' favorite set everywhere it is carried: every
 * genre row, Other, and the shelf, which gains the series at its front when
 * the heart is new to it. Nothing leaves the shelf: an un-hearted series stays
 * with its flag false, and the shelf draws only the hearted.
 */
function withHeart(
  payload: SeriesRowsPayload,
  id: string,
  isFavorite: boolean
): SeriesRowsPayload {
  const rowsOf = (row: SeriesRow) => ({
    ...row,
    series: withFavoriteInList(row.series, id, isFavorite),
  });
  const other = payload.other === null ? [] : [payload.other];
  return {
    ...payload,
    rows: payload.rows.map(rowsOf),
    other: payload.other === null ? null : rowsOf(payload.other),
    favorites: withShelved(
      payload.favorites,
      [...payload.rows, ...other].flatMap((row) => row.series),
      id,
      isFavorite
    ),
  };
}

/** Where the load is: never both loading and errored. */
export type SeriesRowsStatus = 'loading' | 'ready' | 'error';

export interface UseSeriesRowsResult {
  status: SeriesRowsStatus;
  /** The settled query these rows were loaded for. */
  query: LibraryQuery;
  /** The payload that answered `query`; `null` until its own load has landed. */
  landed: SeriesRowsPayload | null;
  /** The genre rows, busiest first; empty unless `status` is `ready`. */
  rows: GenreRowModel[];
  /** The **Episode continue cards** above them. */
  continueWatching: ContinueCardMovie[];
  /** The started playlists' cards, before those in the same row. */
  continuePlaylists: ContinueCarouselItem[];
  /** The Favorites row's series, un-hearted ones kept with their flag off. */
  favorites: PosterCardMovie[];
  /** The genre-less series drawn last; `null` unless one came. */
  other: GenreRowModel | null;
  /** Re-run the load after a failure. */
  retry: () => void;
  /** Save one series' favorite flag, showing the new value at once. */
  toggleFavorite: (id: string, favorite: boolean) => void;
  /** Take the show an **Episode continue card** stands for out of the row. */
  removeFromContinue: (cardId: string) => void;
}

/**
 * Series under **By genre**, `useMovieRows`' shape over series: the URL's
 * settled **Library query** is the load's key, so only a change to it reloads
 * `GET /api/series/rows`; the held payload is drawn per render under the TMDB
 * ratings preference through `seriesCardView`; and a heart saves through
 * `saveSeriesFavorite` by {@link useRowsLoad}, filled at once everywhere the
 * series is carried, put back if the save is refused, and settled by one reload
 * once every confirmed heart has landed, as the movie rows are. A removal from
 * the Continue row, and its reload, are {@link useSeriesContinueRow}'s, or
 * {@link usePlaylistContinueCards}' for a playlist's card.
 */
export function useSeriesRows(): UseSeriesRowsResult {
  const { settled, query } = useSettledLibraryQuery();

  const { status, data, fresh, retry, toggleFavorite } = useRowsLoad(
    () => fetchSeriesRows(query),
    settled,
    withHeart,
    saveSeriesFavorite
  );
  const held = data ?? NO_PAYLOAD;

  const preferences = useCardPreferences();
  const sections = useMemo(
    () => ({
      rows: held.rows.map((row) => toRow(row, preferences)),
      favorites: held.favorites.map((series) =>
        seriesCardView(series, preferences)
      ),
      other: held.other === null ? null : toRow(held.other, preferences),
    }),
    [held, preferences]
  );

  const continueRow = useSeriesContinueRow(held.continueWatching, retry);
  const continuePlaylists = usePlaylistContinueCards(
    held.continuePlaylists,
    retry
  );

  return {
    status,
    query,
    landed: fresh ? data : null,
    ...sections,
    continueWatching: continueRow.cards,
    continuePlaylists,
    retry,
    toggleFavorite,
    removeFromContinue: continueRow.remove,
  };
}
