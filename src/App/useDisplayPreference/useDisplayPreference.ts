import { createContext, useContext } from 'react';

import type { LibraryTab, RowView } from '@/types';

/** What `useDisplayPreference()` hands a consumer. */
export interface DisplayPreferenceApi {
  /**
   * The household's **Ultrawide margins**: `null` until the settings read
   * lands, the stored value after, and `null` still if it never does.
   */
  ultrawideMargins: boolean | null;
  /**
   * Turn it on or off: shown at once, posted, the echo kept, and the previous
   * value put back on a refusal. Never rejects.
   */
  setUltrawideMargins: (on: boolean) => Promise<void>;
  /**
   * The household's _Fill in ratings from TMDB_: `null` until the same read
   * lands — which every caller reads as off — the stored value after.
   */
  tmdbRatings: boolean | null;
  /** Turn it on or off, on `setUltrawideMargins`' bargain. Never rejects. */
  setTmdbRatings: (on: boolean) => Promise<void>;
  /**
   * The household's _Show video quality_: `null` until the same read lands,
   * which every caller reads as off, the stored value after.
   */
  qualityTags: boolean | null;
  /** Turn it on or off, on `setUltrawideMargins`' bargain. Never rejects. */
  setQualityTags: (on: boolean) => Promise<void>;
  /**
   * The household's _First genre only_ (**Lead genre only**): `null` until the
   * same read lands, the stored value after.
   */
  leadGenreOnly: boolean | null;
  /** Turn it on or off, on `setUltrawideMargins`' bargain. Never rejects. */
  setLeadGenreOnly: (on: boolean) => Promise<void>;
  /**
   * The household's _Half-star rating filter_ (**Half-star bands**): `null`
   * until the same read lands, the stored value after.
   */
  halfStarBands: boolean | null;
  /** Turn it on or off, on `setUltrawideMargins`' bargain. Never rejects. */
  setHalfStarBands: (on: boolean) => Promise<void>;
  /**
   * The household's **Moving backdrop**: `null` until the same read lands,
   * which every page reads as off, the stored value after.
   */
  movingBackdrop: boolean | null;
  /** Turn it on or off, on `setUltrawideMargins`' bargain. Never rejects. */
  setMovingBackdrop: (on: boolean) => Promise<void>;
  /**
   * The household's **Start tab**: `null` until the same read lands, the
   * stored tab after.
   */
  startTab: LibraryTab | null;
  /** Choose it, on `setUltrawideMargins`' bargain. Never rejects. */
  setStartTab: (tab: LibraryTab) => Promise<void>;
  /**
   * The Movies tab's **Row view**: `null` until the same read lands, the
   * stored view after.
   */
  movieRowView: RowView | null;
  /** Choose it, on `setUltrawideMargins`' bargain. Never rejects. */
  setMovieRowView: (view: RowView) => Promise<void>;
  /**
   * The Series tab's **Row view**: `null` until the same read lands, the
   * stored view after.
   */
  seriesRowView: RowView | null;
  /** Choose it, on `setUltrawideMargins`' bargain. Never rejects. */
  setSeriesRowView: (view: RowView) => Promise<void>;
}

/**
 * The context object, owned here rather than by the provider so the
 * dependency runs one way — provider → hook — `useSnackbar`'s precedent.
 */
export const DisplayPreferenceContext =
  createContext<DisplayPreferenceApi | null>(null);

/**
 * `{ ultrawideMargins, setUltrawideMargins, tmdbRatings, setTmdbRatings,
 * qualityTags, setQualityTags, leadGenreOnly, setLeadGenreOnly,
 * halfStarBands, setHalfStarBands, movingBackdrop, setMovingBackdrop,
 * startTab, setStartTab, movieRowView, setMovieRowView, seriesRowView,
 * setSeriesRowView }` off the app-level `DisplayPreferenceProvider`. The
 * provider is mounted in `App`, so a consumer outside one is a wiring mistake,
 * and a silent `null` would hide it: it throws, naming itself.
 */
export function useDisplayPreference(): DisplayPreferenceApi {
  const value = useContext(DisplayPreferenceContext);
  if (value === null) {
    throw new Error(
      'useDisplayPreference must be used within a DisplayPreferenceProvider'
    );
  }
  return value;
}
