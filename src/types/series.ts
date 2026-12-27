/**
 * The **Series** and its **Episodes** — the second kind of thing on the
 * shelves, beside the {@link ./movie.ts Movie}. A series stores no watch
 * state of its own — its `watched` is derived from its episodes; each episode carries the movie's watch trio exactly, so
 * its `status` is the movie's derivation. A season is not a record: it is the
 * `season` number on its episodes.
 */
import type { Genre, Subtitle, WatchState, WatchStatus } from './movie';
import type { DeleteFacts } from './libraryTitles';
import type { PlaylistContinueEntry } from './playlists';
import type { VideoQuality } from './quality';
import type { NewSubtitle } from './write';

/** The fully-assembled series model returned by repository reads. */
export interface Series {
  id: string;
  tmdbId: number | null;
  title: string;
  /** The first year it aired, or `null`. */
  year: number | null;
  /** The last year it aired; `null` for a run still open (or unknown). */
  endYear: number | null;
  synopsis: string | null;
  creator: string | null;
  cast: string[];
  rating: number | null;
  isFavorite: boolean;
  posterPath: string | null;
  backdropPath: string | null;
  /**
   * The title in its own language, as TMDB has it; written only by
   * **Enrichment**.
   */
  originalTitle: string | null;
  /** TMDB's score to one decimal — beside the household's rating, never over it. */
  tmdbScore: number | null;
  genres: Genre[];
  /**
   * Its **Series quality**: the rung most of its measured episodes are on, a
   * tie going to the better rung; `null` with none measured. Derived, never
   * stored.
   */
  videoQuality: VideoQuality | null;
  /** True only when every episode is watched; derived, never stored. */
  watched: boolean;
  createdAt: string;
  updatedAt: string;
}

/** One episode of a series, numbered within its season. */
export interface Episode extends StoredVideo {
  id: string;
  seriesId: string;
  season: number;
  number: number;
  title: string | null;
  /** An ISO date, or `null`. */
  airDate: string | null;
  runtimeMinutes: number | null;
  /** Its **Video quality**, read off its picture; `null` until measured. */
  videoQuality: VideoQuality | null;
  watched: boolean;
  resumePositionSeconds: number;
  /** Derived from `watched` + `resumePositionSeconds`; never stored. */
  status: WatchStatus;
  /** A fetched **Still**, a stored path beside the video; `null` until one. */
  stillPath: string | null;
  /**
   * The **Source file**: the video's path relative to its series' Source
   * folder, with forward slashes, as a scan found it; `null` for none.
   */
  sourceFile: string | null;
  subtitles: Subtitle[];
  lastWatchedAt: string | null;
}

/** One **Episode**'s **Watch state**, by its id. */
export interface EpisodeWatchState extends WatchState {
  id: string;
}

/** The **Watch marks** a press can ask of a series' episodes. */
export const WATCH_MARKS = ['watched', 'unwatched', 'reset'] as const;

/**
 * A **Watch mark**: `watched` forgets the **Resume position** and stamps,
 * `unwatched` keeps it, `reset` clears both.
 */
export type WatchMark = (typeof WATCH_MARKS)[number];

/**
 * One entry of the Series tab's Continue Watching: a series' earliest
 * part-watched episode, and the series' id, title and poster — the poster for
 * the card's art. {@link EpisodeRead}'s two halves, without the next.
 */
export interface EpisodeContinueEntry {
  series: { id: string; title: string; posterPath: string | null };
  episode: Episode;
}

/**
 * The Series tab in one call: every series, the episode total, and Continue
 * Watching — one entry per series with a part-watched episode, most recently
 * watched first, at most 15.
 */
export interface SeriesHomePayload {
  series: Series[];
  /** Episodes across every series — the tab's `N series · M episodes`. */
  episodeCount: number;
  continueWatching: EpisodeContinueEntry[];
  /** The started playlists, as `HomePayload`'s. */
  continuePlaylists: PlaylistContinueEntry[];
}

/**
 * One genre row of Series under **By genre**, `HomeRow`'s shape over series:
 * the genre, its **true total** series count, and the capped slice the row
 * shows, in the caller's sort.
 */
export interface SeriesRow {
  genre: string;
  count: number;
  series: Series[];
}

/**
 * Series under **By genre** in one call, `HomePayload`'s rules over series:
 * the episode Continue row, the Favorites row, a row per populated genre
 * busiest first, and the genre-less series as `other` (`null` under a genre
 * filter or when none is left).
 */
export interface SeriesRowsPayload {
  rows: SeriesRow[];
  other: SeriesRow | null;
  favorites: Series[];
  continueWatching: EpisodeContinueEntry[];
  /** The started playlists, as `HomePayload`'s. */
  continuePlaylists: PlaylistContinueEntry[];
}

/**
 * One genre of series in full, or the genre-less series: `GenrePayload`'s
 * shape over series, uncapped, `total` the unfiltered count.
 */
export interface SeriesGenrePayload {
  genre: string;
  total: number;
  series: Series[];
}

/** One season of a series: its episodes in order, and its own next episode. */
export interface SeasonSummary {
  number: number;
  episodes: Episode[];
  /** The season's **Next episode**, derived on the server. */
  next: Episode | null;
  /** The season's **Season poster**, a Stored path; `null` for none. */
  posterPath: string | null;
}

/** The series page in one read: the series, its seasons, its next episode. */
export interface SeriesDetail {
  series: Series;
  seasons: SeasonSummary[];
  /** The series' **Next episode** across every season; `null` for none. */
  next: Episode | null;
  /**
   * Its **Delete facts**: answered by the route, `GET /api/series/:id`, for
   * its Delete dialog; absent on the storage read.
   */
  deleteFacts?: DeleteFacts;
  /**
   * The series' **Backdrop clip**'s **Stored path**: answered by the route
   * too, `null` for none or for one of another video.
   */
  backdropClipPath?: string | null;
}

/** A series as the library is given it; everything but the title optional. */
export interface NewSeries {
  title: string;
  tmdbId?: number;
  year?: number;
  endYear?: number;
  synopsis?: string;
  creator?: string;
  cast?: string[];
  rating?: number;
  /** Its **TMDB rating**; none by default. */
  tmdbScore?: number;
  /** Whether it is hearted; not by default. */
  isFavorite?: boolean;
  posterPath?: string;
  backdropPath?: string;
  genres?: string[];
  /** Its **Media folder** (the Series folder), relative to the Managed media
   *  directory — server side only, never on the wire. Omitted, it is read
   *  off the first episode's path two directories up, else its poster's. */
  mediaFolder?: string;
}

/** An episode as the library is given it, under a series it already holds. */
export interface NewEpisode {
  season: number;
  number: number;
  videoPath: string;
  title?: string;
  airDate?: string;
  runtimeMinutes?: number;
  /** Its **Video quality**, measured from the video; none by default. */
  videoQuality?: VideoQuality;
  /** Whether it has been watched, at zero; not by default. */
  watched?: boolean;
  /**
   * Its resume position, unstamped: the **Sheet resume point**; 0 by
   * default.
   */
  resumePositionSeconds?: number;
  /** Its subtitle tracks, in order, already stored under the Series folder. */
  subtitles?: NewSubtitle[];
  /** Its **Source file**, relative to the series' Source folder; omitted or
   *  `null`, none. */
  sourceFile?: string | null;
  /** The **Library folder** its video is linked into; omitted or `null`, it is
   *  copied — so a {@link StoredVideo} spreads in whole. */
  videoFolderId?: string | null;
  /** Its **Still**, a **Stored path**; none by default. */
  stillPath?: string;
}

/** A **Neighbour episode**: the one before or after another, in its series. */
export interface EpisodeRef {
  id: string;
  season: number;
  number: number;
  title: string | null;
  /** Its **Still**, a **Stored path** — the Up next card's thumbnail; `null`
   *  draws the gradient. */
  stillPath: string | null;
}

/**
 * `GET /api/episodes/:id`, what the player opens an episode with: the episode,
 * its series' id and title for the title line and the Landing, and its two
 * **Neighbour episodes**, `null` before the show's first and after its last.
 */
export interface EpisodeRead {
  episode: Episode;
  series: { id: string; title: string };
  previous: EpisodeRef | null;
  next: EpisodeRef | null;
}

/** What the player is given: a movie or an episode, by id. */
export interface Playable {
  kind: 'movie' | 'episode';
  id: string;
}

/**
 * A row's video as the library holds it — a {@link Playable} is addressed by
 * both: `videoPath` a **Stored path** when `videoFolderId` is `null`, else
 * relative to that **Library folder** — a **Linked video**.
 */
export interface StoredVideo {
  videoPath: string;
  /**
   * The **Library folder** a **Linked video** plays from, its `videoPath`
   * relative to that folder; `null` when `videoPath` is a **Stored path**.
   */
  videoFolderId: string | null;
}
