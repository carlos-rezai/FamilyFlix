/**
 * The canonical domain record and its parts — the one **Movie** the frontend
 * and the `library/` repository agree on. Everything else in `types/` is a
 * contract *about* this record: how it is queried, how it is written, and how
 * it is narrowed for display.
 */

import type { DeleteFacts } from './libraryTitles';
import type { VideoQuality } from './quality';
import type { StoredVideo } from './series';

/** Three-way watch state, derived from `watched` + `resumePositionSeconds`. */
export type WatchStatus = 'unwatched' | 'in-progress' | 'watched';

/**
 * The **Watch state**: what playing or marking leaves on a Movie or Episode,
 * as one value. Its {@link WatchStatus} is derived from the first two.
 */
export interface WatchState {
  watched: boolean;
  resumePositionSeconds: number;
  /** An ISO string, or `null` when it was never watched. */
  lastWatchedAt: string | null;
}

/** A genre tag from the seeded 12-genre pool. */
export interface Genre {
  id: string;
  name: string;
}

/** A subtitle track attached to a movie, in player track order. */
export interface Subtitle {
  id: string;
  path: string;
  language: string;
  position: number;
}

/** The fully-assembled movie model returned by repository reads. */
export interface Movie extends StoredVideo {
  id: string;
  tmdbId: number | null;
  title: string;
  year: number | null;
  runtimeMinutes: number | null;
  /** Its **Video quality**, read off its picture; `null` until measured. */
  videoQuality: VideoQuality | null;
  synopsis: string | null;
  director: string | null;
  cast: string[];
  rating: number | null;
  isFavorite: boolean;
  watched: boolean;
  resumePositionSeconds: number;
  /** Derived from `watched` + `resumePositionSeconds`; never stored. */
  status: WatchStatus;
  posterPath: string | null;
  backdropPath: string | null;
  genres: Genre[];
  subtitles: Subtitle[];
  createdAt: string;
  updatedAt: string;
  /** When the movie was last watched, or `null` if it never was. Written only
   *  by the watch mutators (`setResumePosition`, `markWatched`) and an _Undo_
   *  (`restoreWatchState`); never by an ordinary edit. */
  lastWatchedAt: string | null;
  /**
   * The title in its own language, as TMDB has it; written only by
   * **Enrichment**.
   */
  originalTitle: string | null;
  /** TMDB's score to one decimal — beside the household's rating, never over it. */
  tmdbScore: number | null;
  /**
   * Its **Delete facts**: answered by the detail read, `GET /api/movies/:id`,
   * for its Delete dialog; absent elsewhere.
   */
  deleteFacts?: DeleteFacts;
  /**
   * Its **Backdrop clip**'s **Stored path**: answered by the detail read
   * alone, `null` for none or for one of another video; absent elsewhere.
   */
  backdropClipPath?: string | null;
}
