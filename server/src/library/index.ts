import { openDatabase } from '../db';
import { resetDatabase } from '../db/resetDatabase/resetDatabase';
import type {
  Genre,
  GenreCount,
  GenreListPayload,
  GenrePayload,
  GenreQuery,
  EnrichScope,
  Episode,
  EpisodeRead,
  EpisodeWatchState,
  HomePayload,
  LibraryQuery,
  LibraryTab,
  RowView,
  Movie,
  MoviePatch,
  MovieGridPayload,
  MovieQuery,
  NewEpisode,
  NewMovie,
  NewPlaylist,
  NewSeries,
  NewSubtitle,
  Playlist,
  PlaylistCursor,
  PlaylistDetail,
  PlaylistItemRef,
  PlaylistSummary,
  Series,
  SeriesDetail,
  SeriesHomePayload,
  SeriesRowsPayload,
  SeriesGenrePayload,
  Settings,
  StoredVideo,
  VideoQuality,
  WatchMark,
  WatchState,
} from '@/types';
import { createMovieReader } from './read/read';
import { createBrowse } from './browse/browse';
import { createHome } from './home/home';
import { createGenre } from './genre/genre';
import { createWrite } from './write/write';
import { createWatch } from './watch/watch';
import { createCuration } from './curation/curation';
import { createSettings } from './settings/settings';
import {
  createFolders,
  type FolderRemoval,
  type StoredLibraryFolder,
} from './folders/folders';
import {
  createEnrich,
  type EnrichmentCounts,
  type MovieEnrichment,
  type TitleSource,
} from './enrich/enrich';
import {
  createSeriesEnrich,
  type EpisodeEnrichment,
  type SeriesEnrichment,
  type StillSource,
} from './series/enrich/enrich';
import { createSeriesReader } from './series/read/read';
import { createSeriesBrowse } from './series/browse/browse';
import {
  createSeriesWrite,
  type SeriesEdit,
  type SeasonPosterEdit,
  type SeriesUpdate,
} from './series/write/write';
import { createSeriesCuration } from './series/curation/curation';
import { createSeriesWatch } from './series/watch/watch';
import { createTitles, type StoredLibraryTitles } from './titles/titles';
import { createHolding, type HeldTitle } from './holding/holding';
import { createLastSync } from './lastSync/lastSync';
import { createLeftOut, type LeftOutVideo } from './leftOut/leftOut';
import { createChanges, type ChangeListener } from './changes/changes';
import {
  createUnmeasuredVideos,
  type MeasuredKind,
  type UnmeasuredVideo,
} from './unmeasuredVideos/unmeasuredVideos';
import {
  createBackdropClips,
  type ClippedKind,
  type UnclippedTitle,
} from './backdropClips/backdropClips';
import { createHeldArt } from './heldArt/heldArt';
import { createFillRecords, type FillRecord } from './fillRecords/fillRecords';
import {
  createPlaylists,
  type PlaylistItemsSaving,
  type PlaylistMaking,
  type PlaylistRenaming,
  type PlaylistRestoring,
} from './playlists/playlists';

export type { MovieEnrichment, TitleSource } from './enrich/enrich';
export type { FolderRemoval, StoredLibraryFolder } from './folders/folders';
export type { HeldTitle } from './holding/holding';
export type { LeftOutVideo } from './leftOut/leftOut';
export type { FileStamp, FillRecord } from './fillRecords/fillRecords';
export type { ChangeListener } from './changes/changes';
export type {
  MeasuredKind,
  UnmeasuredVideo,
} from './unmeasuredVideos/unmeasuredVideos';
export type {
  ClippedKind,
  UnclippedTitle,
} from './backdropClips/backdropClips';
export type {
  LinkedVideo,
  StoredLibraryMovie,
  StoredLibrarySeries,
  StoredLibraryTitles,
} from './titles/titles';
export type {
  EpisodeEdit,
  SeriesEdit,
  SeasonPosterEdit,
  SeriesUpdate,
} from './series/write/write';
export type {
  EpisodeEnrichment,
  SeriesEnrichment,
  StillSource,
} from './series/enrich/enrich';

/**
 * The repository seam every consumer (routes, importer, player) reads and writes
 * the library through; nothing else in the app talks to SQLite.
 *
 * The movie lifecycle, browse, watch, and curation methods land in later slices
 * (issues for Phases 3–4); this slice (issue #3) adds the write→read tracer
 * bullet: a transactional `addMovie` and a full-model `getMovie`.
 */
export interface LibraryStorage {
  /**
   * Insert a movie and its genres (ordered), cast, and subtitles in one
   * transaction, returning the fully-assembled persisted model. A failure inside
   * the transaction commits nothing.
   */
  addMovie(input: NewMovie): Movie;
  /**
   * Edit a movie in one transaction, refresh `updated_at`, and return the
   * persisted full model. This is the single general write path: any column can
   * be patched (including watch state, favorite, and rating), a supplied
   * `genres`/`subtitles` replaces that whole collection, and an omitted key
   * leaves its column/collection untouched. It applies no side-effect conventions
   * — the dedicated mutators (`markWatched`, `setResumePosition`, `setFavorite`,
   * `setRating`) own the hot-path and side-effect behaviors. Throws on an unknown
   * id; a failure inside the transaction commits nothing.
   */
  updateMovie(id: string, patch: MoviePatch): Movie;
  /**
   * Append tracks after a movie's own, in order, its held tracks kept with
   * their ids: a rescan's tracks of languages the film lacks.
   */
  addMovieSubtitles(id: string, subtitles: readonly NewSubtitle[]): void;
  /** {@link addMovieSubtitles} over one **Episode**. */
  addEpisodeSubtitles(id: string, subtitles: readonly NewSubtitle[]): void;
  /**
   * A **Sync**'s write: the columns `fields` names and only those — never
   * `rating`, `watched`, `resume_position_seconds` or `last_watched_at`.
   */
  enrichMovie(id: string, fields: MovieEnrichment): void;
  /** {@link enrichMovie} over a **Series** — never its rating or favorite. */
  enrichSeries(id: string, fields: SeriesEnrichment): void;
  /**
   * {@link enrichMovie} over one **Episode** — never `watched`,
   * `resume_position_seconds` or `last_watched_at`.
   */
  enrichEpisode(id: string, fields: EpisodeEnrichment): void;
  /**
   * A **Sync**'s write of one season's **Season poster** — an upsert over
   * `(seriesId, season)`, refusing a series the library does not hold.
   */
  setSeasonPoster(seriesId: string, season: number, posterPath: string): void;
  /**
   * Each episode's **Still source** by episode id for one series; an episode
   * with no still is absent.
   */
  stillSourcesOf(seriesId: string): ReadonlyMap<string, StillSource>;
  /**
   * {@link moviesInScope} over the series: those without a synopsis or a
   * poster, all of them, or those created or given a new episode since.
   */
  seriesInScope(
    scope: Exclude<EnrichScope, 'single' | 'picked'>,
    since?: string
  ): Series[];
  /**
   * The titles a library-wide **Sync** snapshots, with their current values:
   * `missing` — every film without a synopsis or without a poster — `all`, or
   * `added`, every film created at or after `since`.
   */
  moviesInScope(
    scope: Exclude<EnrichScope, 'single' | 'picked'>,
    since?: string
  ): Movie[];
  /**
   * Every **Movie** and **Series** in the library, and those of them with
   * **Full details** — a synopsis and a poster both — and those with a
   * **Sync gap**, what _Only what's missing_ will sync. Zeros when empty.
   * Given a `since`, also those created at or after it.
   */
  enrichmentCounts(since?: string): EnrichmentCounts;
  /**
   * Delete a movie, cascading to its `movie_genres` and `subtitles` rows so no
   * orphans remain. A silent, idempotent no-op for an unknown id.
   */
  deleteMovie(id: string): void;
  /** Assemble and return the full movie model, or `null` for an unknown id. */
  getMovie(id: string): Movie | null;
  /**
   * {@link getMovie} over a **Series**: the assembled series, or `null` for an
   * id the library does not hold as one, a movie's among them.
   */
  getSeries(id: string): Series | null;
  /**
   * Browse the library through one parameterized query: a required sort plus any
   * combination of genre / ratingBand / search / favoritesOnly / continueOnly
   * filters. Returns fully-assembled movies, or `[]` when nothing matches.
   */
  listMovies(query: MovieQuery): Movie[];
  /**
   * Search movies by case-insensitive substring of the title, the synopsis, or a
   * genre name, returning fully-assembled movies (or `[]`) — one entry per movie
   * however many of those arms match. Equivalent to a `listMovies` call with the
   * `search` filter.
   */
  searchMovies(text: string): Movie[];
  /**
   * List only genres with at least one movie, each with its movie count, by
   * **Genre membership**: under **Lead genre only** a film counts for its
   * **Lead genre** alone.
   */
  listGenres(): GenreCount[];
  /**
   * The **Next genres** after a **Genre chain**: the genre at the next rank of
   * each film the chain keeps, counted busiest first then A to Z, with how
   * many films the chain keeps (the **Then pill**'s _Any_). Blind to any
   * search, so the pill's counts stay put while the parent types. A chain no
   * film begins with answers an empty list and `0`, not an error.
   */
  listNextGenres(chain: string[]): GenreListPayload;
  /**
   * Every genre a film may be filed under — the whole seeded pool, in migration
   * order, including the ones no movie carries. Deliberately a different answer
   * from {@link listGenres}: that one draws a filter over what is on the
   * shelves, this one draws the **Movie form**'s chips, and only the second can
   * file a film under a genre that has no row yet.
   */
  listGenrePool(): Genre[];
  /**
   * How many movies the library holds — the "All Genres" tally behind the genre
   * dropdown. Deliberately not a sum of {@link listGenres}: a movie tagged with
   * several genres is counted once, and an untagged one — which earns no genre
   * row — is counted too. `0` for an empty library.
   */
  countMovies(): number;
  /** How many films the library holds under no genre: the **Other row**'s count. */
  countGenreLess(): number;
  /**
   * The browse home in one call: the in-progress movies as `continueWatching`,
   * the favorited ones as `favorites`, plus a `rows` entry per populated genre
   * (busiest genre first), each carrying the genre's true movie count. Every
   * section is capped at 15, and every one is `[]` for an empty library. The
   * sections overlap freely — one movie can be in all three.
   *
   * An optional `query` **filters** every section alike, and drops any row it
   * empties; a row's `count` stays the genre's unfiltered total. Omitting it is
   * the unfiltered home in the default order.
   *
   * Its **sort** reaches every section but one: `continueWatching` always comes
   * back most-recently-watched-first, whatever the query asks for, because a
   * resume queue's order is part of what that shelf means rather than something
   * the header sets. `favorites` and the genre rows take the caller's sort.
   */
  getHome(query?: LibraryQuery): HomePayload;
  /**
   * Movies under the **All** **Row view**: every movie the query keeps,
   * uncapped and in its sort, genre-less ones included, with the continue
   * section built exactly as `getHome` builds it.
   */
  getMovieGrid(query: LibraryQuery): MovieGridPayload;
  /**
   * One genre in full, in one call: the name as it was asked for, the genre's
   * **unfiltered** movie count, and every movie tagged with it — uncapped,
   * because this is the call behind a genre row's "View all".
   *
   * An optional `query` narrows the list to a search term and orders it; `total`
   * stays the genre's own count however far the search narrows the list, so "12
   * of 214 titles" keeps the number the row promised. Omitting the query — or
   * just its sort — is the genre in the default order. A genre the library does
   * not hold is `{ genre, total: 0, movies: [] }`, not an error.
   */
  getGenre(name: string, query?: Partial<GenreQuery>): GenrePayload;
  /**
   * Every film with no genre in full, the Genre page's `other` mode: `getGenre`'s
   * shape with a blank `genre`, uncapped, `total` the unfiltered count.
   */
  getGenreLess(query?: Partial<GenreQuery>): GenrePayload;
  /**
   * Persist the resume position (seconds into the file), and stamp
   * `last_watched_at` with the current ISO time — this is the call that means
   * "we are watching this", and that stamp is what orders the Continue Watching
   * row. Called constantly during playback, so it stays a cheap two-column
   * write; `updated_at` is still untouched, a general edit's timestamp being a
   * different fact from a watch.
   */
  setResumePosition(id: string, seconds: number): void;
  /**
   * Mark a movie watched. By convention this also zeroes
   * `resume_position_seconds`, so a finished movie leaves the Continue Watching
   * row, and it stamps `last_watched_at` alongside {@link setResumePosition} —
   * finishing a movie is watching it.
   */
  markWatched(id: string): void;
  /** Clear the watched flag, leaving any resume position untouched. */
  markUnwatched(id: string): void;
  /**
   * What an _Undo_ writes over a movie: its **Watch state** set exactly as
   * given, the stamp included.
   */
  restoreWatchState(id: string, state: WatchState): void;
  /**
   * Take a movie out of the Continue Watching row (**Removed from Continue**),
   * or put it back. Its watch state is untouched, so the next watch brings it
   * back by itself.
   */
  setContinueRemoved(id: string, removed: boolean): void;
  /** `setResumePosition` over an **Episode**: the position, stamped. */
  setEpisodeResumePosition(id: string, seconds: number): void;
  /**
   * The **Sheet resume point** over one **Episode**: the position, with no
   * stamp, since no date is invented.
   */
  setEpisodeResumePoint(id: string, seconds: number): void;
  /**
   * The movie's watched toggle over one **Episode** — watched zeroes the resume
   * position, unwatched keeps it. Answers whether the library holds it.
   */
  setEpisodeWatched(id: string, value: boolean): boolean;
  /**
   * A **Watch mark** over the episodes named, all of them or none. Answers the
   * changed episodes' earlier **Watch states**, in episode order, or `null`
   * when the series does not hold every id.
   */
  markEpisodes(
    seriesId: string,
    ids: readonly string[],
    as: WatchMark
  ): EpisodeWatchState[] | null;
  /**
   * What an _Undo_ writes: each **Watch state** set exactly as given, all of
   * them or none. Answers whether the series holds every id.
   */
  restoreEpisodes(
    seriesId: string,
    states: readonly EpisodeWatchState[]
  ): boolean;
  /**
   * {@link setContinueRemoved} over a series: any of its episodes watched later
   * brings it back. Answers whether the library holds the series; a movie's id
   * is not one.
   */
  setSeriesContinueRemoved(seriesId: string, removed: boolean): boolean;
  /**
   * Toggle the favorite flag, surfaced through the partial `is_favorite` index
   * that powers the Favorites row.
   */
  setFavorite(id: string, value: boolean): void;
  /**
   * Set a 0–10 half-star rating, or clear it to unrated with `null` (distinct
   * from a stored `0`). An out-of-range value is rejected by the schema CHECK
   * and never persisted.
   */
  setRating(id: string, units: number | null): void;
  /**
   * The household's settings, the default applied where a row is absent, so
   * no caller has to know what it is. Reading never writes the default down.
   * `library/` is the one SQLite door: two methods over one table is not a
   * domain, and `localStorage` is a device's, not the household's.
   */
  settings(): Settings;
  /**
   * Store the preferred subtitle language — an upsert, so the second write
   * replaces the first. Membership in the **Language pool** is not checked: a
   * display vocabulary, not a constraint, the rule a **Subtitle**'s own
   * language follows.
   */
  setSubtitleLanguage(language: string): void;
  /**
   * Store the **Preferred audio language** — the subtitle language's twin: an
   * upsert, membership in the **Language pool** not checked.
   */
  setAudioLanguage(language: string): void;
  /**
   * Store **Ultrawide margins** — an upsert, so the second write replaces the
   * first. `settings()` reads it back with the default, off, applied.
   */
  setUltrawideMargins(on: boolean): void;
  /**
   * Store _Fill in ratings from TMDB_ — an upsert; `settings()` reads it back
   * with the default, on, applied.
   */
  setTmdbRatings(on: boolean): void;
  /**
   * Store _Show video quality_: an upsert; `settings()` reads it back with
   * the default, on, applied.
   */
  setQualityTags(on: boolean): void;
  /**
   * Store _First genre only_ (**Lead genre only**): an upsert; `settings()`
   * reads it back with the default, off, applied.
   */
  setLeadGenreOnly(on: boolean): void;
  /**
   * Store _Half-star rating filter_ (**Half-star bands**): an upsert;
   * `settings()` reads it back with the default, off, applied.
   */
  setHalfStarBands(on: boolean): void;
  /**
   * Store _Moving backdrop_: an upsert; `settings()` reads it back with the
   * default, off, applied.
   */
  setMovingBackdrop(on: boolean): void;
  /**
   * Store the **Start tab**: an upsert; `settings()` reads it back with the
   * default, Movies, applied to an absent or unknown value.
   */
  setStartTab(tab: LibraryTab): void;
  /**
   * Store the Movies tab's **Row view**: an upsert; `settings()` reads it back
   * with the default, By genre, applied to an absent or unknown value.
   */
  setMovieRowView(view: RowView): void;
  /**
   * Store the Series tab's **Row view**: an upsert; `settings()` reads it back
   * with the default, All, applied to an absent or unknown value.
   */
  setSeriesRowView(view: RowView): void;
  /**
   * The maintainer's TMDB key, `null` when none is stored — no default. Kept
   * in the same `settings` table but not a household preference, so
   * `settings()` never carries it.
   */
  tmdbKey(): string | null;
  /** Store the TMDB key — an upsert, so the second write replaces the first. */
  setTmdbKey(key: string): void;
  /** When a Sync last reached review, as an ISO string; `null` for never. */
  enrichmentLastSyncedAt(): string | null;
  /** Stamp when a Sync reached review — an upsert, like the key. */
  setEnrichmentLastSyncedAt(at: string): void;
  /**
   * Record where a **Movie** or **Series** came from, both columns in one
   * call: the **Library folder** it was found under and its Source folder
   * relative to that folder — and for a **Collection folder** film its
   * **Source file**, `null` for any other. Answers whether the library holds
   * that id.
   */
  setSourceFolder(
    id: string,
    folderId: string,
    sourceFolder: string,
    sourceFile?: string | null
  ): boolean;
  /**
   * Where a Movie or Series was recorded as coming from: its Library folder's
   * id and its Source folder, read together — `null` for a title with no
   * folder.
   */
  titleSource(id: string): TitleSource | null;
  /**
   * A title's recorded **Media folder**, relative to the Managed media
   * directory — the one way `Media` finds its folder; `null` for an id that
   * kind does not hold. Never on the wire.
   */
  mediaFolderOf(kind: 'movie' | 'series', id: string): string | null;
  /**
   * Record a title's **Media folder** late, over whatever was recorded: what
   * the **Late reserve** writes once it has reserved one.
   */
  recordMediaFolder(kind: 'movie' | 'series', id: string, folder: string): void;
  /**
   * Where a Movie or Series sits on disk: its Library folder's path joined to
   * its Source folder — `null` for a title with no folder.
   */
  sourcePath(id: string): string | null;
  /**
   * The id of the **Movie** or **Series** recorded at this Library folder and
   * Source folder, whatever its title says now — `null` when none is. Given
   * a **Source file**, only the Collection folder film recorded with it.
   */
  titleAt(
    folderId: string,
    sourceFolder: string,
    sourceFile?: string | null
  ): string | null;
  /**
   * The **Held video** rule: the title whose video already lies at this path
   * under this Library folder, relative to it with forward slashes, as a
   * **Linked video** is spelled: a film's or an episode's Linked video, or
   * an episode's **Source file** under its series' Source folder. `null`
   * when none does; one of a double rather than a refusal.
   */
  titleHolding(folderId: string, videoPath: string): HeldTitle | null;
  /**
   * Record **Left-out videos**, each a Library folder's id and a path spelled
   * as a **Linked video**'s; one already recorded is kept once, not refused.
   */
  leaveOut(entries: readonly LeftOutVideo[]): void;
  /** One Library folder's **Left-out videos**, and only that folder's. */
  leftOut(folderId: string): ReadonlySet<string>;
  /** Forget exactly these **Left-out videos**. */
  clearLeftOut(entries: readonly LeftOutVideo[]): void;
  /** Forget every **Left-out video** of one folder, answering how many went. */
  bringBack(folderId: string): number;
  /**
   * The **Fill records** of one Library folder at these paths, each relative
   * to it and `/`-joined; a path with no record is absent. What the **Layout
   * fill** reads before it writes: a file it wrote, still as it left it, is
   * **Replaced art** when the held art changes. Only files written since the
   * table, or since a **Factory reset** erased it, have one; nothing adopts
   * the files already in a folder.
   */
  fillRecordsIn(folderId: string, paths: readonly string[]): FillRecord[];
  /**
   * Save **Fill records** of one Library folder, upserted by path. Tells no
   * **Library change**: what the **Layout fill** wrote is not a library edit.
   * An unlisted folder drops its records; a deleted title keeps them.
   */
  recordFills(folderId: string, records: readonly FillRecord[]): void;
  /**
   * Insert a **Series** and its genres (ordered) in one transaction, and
   * return the assembled model. It carries no watch state: that lives on its
   * episodes. Given episodes, they are written in the same transaction, so a
   * refused one commits nothing.
   */
  addSeries(
    input: NewSeries,
    episodes?: readonly NewEpisode[],
    seasonPosters?: readonly SeasonPosterEdit[]
  ): Series;
  /**
   * Insert one **Episode** under a held series, unwatched at zero. A second
   * episode under one series, season and number is refused by the schema.
   */
  addEpisode(seriesId: string, input: NewEpisode): Episode;
  /**
   * Delete a **Series**; the cascade takes its episodes, genres and subtitle
   * tracks. A silent, idempotent no-op for an unknown id, {@link deleteMovie}'s
   * shape.
   */
  deleteSeries(id: string): void;
  /**
   * The **Take out** of a show's gone episodes: their rows go, tracks by
   * cascade, answering the **Stored paths** no row points at any more.
   */
  removeEpisodes(seriesId: string, episodeIds: readonly string[]): string[];
  /**
   * The **Series edit job**'s save in one transaction — the fields, the
   * **Two-pass renumber**, the inserts and the removals — answering the series
   * and the **Stored paths** left unreferenced, or `null` for a series not
   * held. An unknown or repeated id, or a pair of numbers twice, throws.
   */
  updateSeries(id: string, edit: SeriesEdit): SeriesUpdate | null;
  /**
   * The series' Favorites toggle — `setFavorite` over the series table.
   * Answers whether the library holds that series; a movie's id is not one.
   */
  setSeriesFavorite(id: string, value: boolean): boolean;
  /**
   * The series' household rating — `setRating` over the series table, `null`
   * clearing it. Answers whether the library holds that series.
   */
  setSeriesRating(id: string, units: number | null): boolean;
  /**
   * One **Episode** as the player opens it: the episode, its series' id and
   * title, and the next episode the series holds — or `null` for an id the
   * library does not hold as an episode, a movie's among them.
   */
  getEpisodeRead(id: string): EpisodeRead | null;
  /**
   * The series the **Library query** keeps, in its sort; the episode total
   * across them; and the Continue row narrowed by the same filters.
   */
  getSeriesHome(query?: LibraryQuery): SeriesHomePayload;
  /**
   * Series under **By genre**, `getHome`'s rules over series: a row per
   * populated genre busiest first with its true count, the genre-less series
   * as `other`, the favorites in the caller's sort, and the Continue row as
   * `getSeriesHome` builds it. Under **Lead genre only** a series sits in its
   * **Lead genre**'s row alone.
   */
  getSeriesRows(query: LibraryQuery): SeriesRowsPayload;
  /**
   * Each genre series carry, counted in series by **Genre membership**, with
   * the series total.
   */
  listSeriesGenres(): GenreListPayload;
  /**
   * One genre's series in full, `getGenre`'s rules over series: uncapped, the
   * search and sort applied, `total` the genre's unfiltered count, both by
   * **Genre membership**.
   */
  getSeriesGenre(name: string, query?: Partial<GenreQuery>): SeriesGenrePayload;
  /** The genre-less series in full, `getGenreLess`'s rules over series. */
  getSeriesGenreLess(query?: Partial<GenreQuery>): SeriesGenrePayload;
  /** `listNextGenres` over series: the **Next genres** counted in series. */
  listNextSeriesGenres(chain: string[]): GenreListPayload;
  /** A series' episodes in season, then episode order; `[]` for none. */
  listEpisodes(seriesId: string): Episode[];
  /**
   * The series page in one read: the series, its seasons in order each with
   * its episodes and its **Next episode**, and the series' own — or `null`
   * for an id the library does not hold as a series.
   */
  getSeriesDetail(id: string): SeriesDetail | null;
  /**
   * The **Library folders** in the order they were added, each with its title
   * count — the movies and series recorded against it.
   */
  libraryFolders(): StoredLibraryFolder[];
  /** List a folder, answering it. Throws on a path already listed. */
  addLibraryFolder(path: string): StoredLibraryFolder;
  /**
   * Take a folder off the list in one transaction, keeping its titles and
   * forgetting only where they came from — `library_folder_id` and
   * `source_folder` nulled on that folder's titles alone. A folder a **Linked
   * video** plays from is not removed: `in-use`, with how many titles do,
   * counted in the same transaction.
   */
  removeLibraryFolder(id: string): FolderRemoval;
  /** Stamp exactly the folders named as read by a run at `at`, an ISO moment. */
  markScanned(ids: readonly string[], at: string): void;
  /**
   * The SHA-256, in hex, of a folder's **Library sheet** as this library last
   * wrote or read it; `null` when it has done neither.
   */
  sheetHash(id: string): string | null;
  /** Store a folder's sheet hash. */
  setSheetHash(id: string, hash: string): void;
  /**
   * The folder's **Linked videos**: the relative path of every film and
   * episode playing from it, by path.
   */
  linkedVideoPaths(id: string): string[];
  /**
   * **Relocate** a folder: its path changed, its id and all recorded against
   * it kept. Throws on a path already listed, changing nothing.
   */
  relocateLibraryFolder(id: string, path: string): void;
  /**
   * The **Manage library page**'s raw facts: every film and every series, each
   * list A–Z by title, with its **Details state**, its counts, its Library,
   * Source and Media folders as recorded, and its linked videos.
   */
  libraryTitles(): StoredLibraryTitles;
  /** How many titles the library holds, films and series together. */
  titleCount(): number;
  /**
   * **Clear details** on a film, one transaction — the **Stored paths** it
   * let go, or `null` for an id not held as a film.
   */
  clearMovieDetails(id: string): string[] | null;
  /**
   * **Clear details** on a series, one transaction — the **Stored paths** it
   * let go, or `null` for an id not held as a series.
   */
  clearSeriesDetails(id: string): string[] | null;
  /** Every **Playlist**, in the order made. */
  listPlaylists(): PlaylistSummary[];
  /** One **Playlist**, or `null` for an id not held. */
  getPlaylist(id: string): PlaylistDetail | null;
  /**
   * Make a **Playlist** in one transaction. An item naming a title the library
   * doesn't hold, or a name in use whatever its case, writes nothing and says
   * which.
   */
  addPlaylist(input: NewPlaylist): PlaylistMaking;
  /**
   * Write a playlist's whole list of items, or nothing: one naming a title the
   * library doesn't hold is refused.
   */
  savePlaylistItems(id: string, items: PlaylistItemRef[]): PlaylistItemsSaving;
  /**
   * Put a whole **Playlist** back as it was, order, cursor and stamps, in one
   * transaction, leaving out a title deleted meanwhile. One deleted since is
   * made again in its old spot. Nothing is written for a name another playlist
   * has.
   */
  restorePlaylist(whole: Playlist): PlaylistRestoring;
  /**
   * Rename a playlist in one transaction, writing nothing for an id not held or
   * a name another playlist has, whatever its case.
   */
  savePlaylistName(id: string, name: string): PlaylistRenaming;
  /** Turn a playlist's **Loop** on or off: `false` for an id not held. */
  savePlaylistLoop(id: string, loop: boolean): boolean;
  /**
   * Put a playlist's **Playlist cursor** on an entry, or clear it, and stamp
   * when it was last played: `false` for an id not held.
   */
  savePlaylistCursor(id: string, cursor: PlaylistCursor | null): boolean;
  /**
   * {@link setContinueRemoved} over a playlist, until it is next played:
   * `false` for an id not held.
   */
  setPlaylistContinueRemoved(id: string, removed: boolean): boolean;
  /**
   * Delete a playlist and its list, answering it as it was, or `null` for an id
   * not held. Its titles and their watch history are left alone.
   */
  deletePlaylist(id: string): Playlist | null;
  /**
   * **Factory reset**'s erase: every row of every table but the **Genre
   * pool**, in one transaction — all or nothing. The same kind of seam
   * {@link close} is, so the router never reaches `db/` itself.
   */
  reset(): void;
  /**
   * Subscribe to every write that changes a cell of a **Library sheet**: an
   * add, an edit, a delete, Clear details, a Sync, an import or a scan, a
   * rating, a heart, a Status crossing. The listener is handed the **Library
   * change**: the **Library folders** the write touched, then the titles it
   * touched (an episode's write names its series; a scan stamp names none).
   * A write under no folder, and a **Watch tick** that crosses no Status,
   * call nothing. Answers the unsubscribe.
   */
  onChange(listener: ChangeListener): () => void;
  /**
   * The **Quality sweep**'s read: every held movie and episode with no
   * **Video quality**, movies first A to Z, then episodes by series A to Z,
   * season and number, each as its kind, its id and its video.
   */
  unmeasuredVideos(): UnmeasuredVideo[];
  /**
   * The **Quality sweep**'s write: one row's `video_quality` and nothing
   * else, its runtime left as it was.
   */
  recordVideoQuality(
    kind: MeasuredKind,
    id: string,
    quality: VideoQuality
  ): void;
  /**
   * The **Art sweep**'s read: every poster, backdrop, **Season poster** and
   * **Still** the rows name, each a Managed **Stored path**.
   */
  heldArt(): string[];
  /**
   * The **Clip sweep**'s read: every title with no **Backdrop clip** of its
   * **Clip source**, movies, then series, each A to Z and with that video.
   */
  unclippedTitles(): UnclippedTitle[];
  /**
   * A title's **Clip source**, or `null` for no such title and for a series
   * with no **Episode**.
   */
  clipSourceOf(kind: ClippedKind, id: string): StoredVideo | null;
  /**
   * The **Stored path** of a title's **Backdrop clip**; `null` for none, or
   * for one cut from another video.
   */
  backdropClipOf(kind: ClippedKind, id: string): string | null;
  /**
   * Record a title's **Backdrop clip** and the video it was cut from, over
   * any it has. Tells no **Library change**: no sheet cell changes.
   */
  recordBackdropClip(
    kind: ClippedKind,
    id: string,
    source: StoredVideo,
    path: string
  ): void;
  /**
   * The **Last sync** as it was kept, its text the sync's own to read; `null`
   * when none is.
   */
  lastSync(): string | null;
  /** Keep a Last sync in the place of any other. */
  keepLastSync(kept: string): void;
  /** Forget the Last sync, as when its row can't be read. */
  dropLastSync(): void;
  /** Close the underlying database connection. */
  close(): void;
}

/**
 * Build a {@link LibraryStorage} backed by a SQLite database at `dbPath`. Opening
 * runs pending migrations, so a fresh database is created and seeded on first use.
 * Statements are prepared once here and reused per call.
 */
export function createSqliteStorage(dbPath: string): LibraryStorage {
  const db = openDatabase(dbPath);

  const settingsRepository = createSettings(db);
  const tmdbRatings = () => settingsRepository.settings().tmdbRatings;
  const reader = createMovieReader(db);
  const leadGenreOnly = () => settingsRepository.settings().leadGenreOnly;
  const browse = createBrowse(db, reader, tmdbRatings, leadGenreOnly);
  const playlists = createPlaylists(db);
  const home = createHome(browse, playlists);
  const genre = createGenre(browse);
  const write = createWrite(db, reader);
  const watch = createWatch(db);
  const curation = createCuration(db);
  const folders = createFolders(db);
  const seriesReader = createSeriesReader(db);
  const enrich = createEnrich(db, reader);
  const seriesEnrich = createSeriesEnrich(db, seriesReader);
  const seriesBrowse = createSeriesBrowse(
    db,
    seriesReader,
    tmdbRatings,
    leadGenreOnly,
    playlists
  );
  const seriesWrite = createSeriesWrite(db, seriesReader);
  const seriesCuration = createSeriesCuration(db);
  const seriesWatch = createSeriesWatch(db);
  const titles = createTitles(db);
  const holding = createHolding(db);
  const leftOut = createLeftOut(db);
  const changes = createChanges(db);
  const unmeasured = createUnmeasuredVideos(db);
  const held = createHeldArt(db);
  const clips = createBackdropClips(db);
  const fills = createFillRecords(db);
  const lastSync = createLastSync(db);
  const { touch, folderOfTitle, onTitle, beforeTitle, onEpisode } = changes;

  return {
    addMovie: changes.onCreated(write.addMovie),
    updateMovie: onTitle(write.updateMovie),
    addMovieSubtitles: onTitle(write.addMovieSubtitles),
    addEpisodeSubtitles: onEpisode(seriesWrite.addEpisodeSubtitles),
    enrichMovie: onTitle(enrich.enrichMovie),
    enrichSeries: onTitle(seriesEnrich.enrichSeries),
    enrichEpisode: onEpisode(seriesEnrich.enrichEpisode),
    setSeasonPoster: onTitle(seriesEnrich.setSeasonPoster),
    stillSourcesOf: seriesEnrich.stillSourcesOf,
    moviesInScope: enrich.moviesInScope,
    seriesInScope: seriesEnrich.seriesInScope,
    enrichmentCounts: enrich.enrichmentCounts,
    deleteMovie: beforeTitle(write.deleteMovie),
    getMovie: reader.getMovie,
    getSeries: seriesReader.getSeries,
    listMovies: browse.listMovies,
    searchMovies: browse.searchMovies,
    listGenres: browse.listGenres,
    listNextGenres: browse.listNextGenres,
    listGenrePool: browse.listGenrePool,
    countMovies: browse.countMovies,
    countGenreLess: browse.countGenreLess,
    getHome: home.getHome,
    getMovieGrid: home.getMovieGrid,
    getGenre: genre.getGenre,
    getGenreLess: genre.getGenreLess,
    setResumePosition: changes.onCrossing('movie', watch.setResumePosition),
    markWatched: onTitle(watch.markWatched),
    markUnwatched: onTitle(watch.markUnwatched),
    restoreWatchState: onTitle(watch.restoreWatchState),
    // Not `onTitle`: the Library sheet holds nothing of it to rewrite.
    setContinueRemoved: watch.setContinueRemoved,
    setEpisodeResumePosition: changes.onCrossing(
      'episode',
      seriesWatch.setEpisodeResumePosition
    ),
    setEpisodeResumePoint: onEpisode(seriesWatch.setEpisodeResumePoint),
    setEpisodeWatched: onEpisode(seriesWatch.setEpisodeWatched),
    markEpisodes: onTitle(seriesWatch.markEpisodes),
    restoreEpisodes: onTitle(seriesWatch.restoreEpisodes),
    // Not `onTitle`, as `setContinueRemoved` isn't.
    setSeriesContinueRemoved: seriesWatch.setSeriesContinueRemoved,
    setFavorite: onTitle(curation.setFavorite),
    setRating: onTitle(curation.setRating),
    settings: settingsRepository.settings,
    setSubtitleLanguage: settingsRepository.setSubtitleLanguage,
    setAudioLanguage: settingsRepository.setAudioLanguage,
    setUltrawideMargins: settingsRepository.setUltrawideMargins,
    setTmdbRatings: settingsRepository.setTmdbRatings,
    setQualityTags: settingsRepository.setQualityTags,
    setLeadGenreOnly: settingsRepository.setLeadGenreOnly,
    setHalfStarBands: settingsRepository.setHalfStarBands,
    setMovingBackdrop: settingsRepository.setMovingBackdrop,
    setStartTab: settingsRepository.setStartTab,
    setMovieRowView: settingsRepository.setMovieRowView,
    setSeriesRowView: settingsRepository.setSeriesRowView,
    tmdbKey: settingsRepository.tmdbKey,
    setTmdbKey: settingsRepository.setTmdbKey,
    enrichmentLastSyncedAt: settingsRepository.enrichmentLastSyncedAt,
    setEnrichmentLastSyncedAt: settingsRepository.setEnrichmentLastSyncedAt,
    setSourceFolder(id, folderId, sourceFolder, sourceFile) {
      const before = folderOfTitle(id);
      const held = enrich.setSourceFolder(
        id,
        folderId,
        sourceFolder,
        sourceFile
      );
      touch([before, folderOfTitle(id)], [id]);
      return held;
    },
    titleSource: enrich.titleSource,
    mediaFolderOf: enrich.mediaFolderOf,
    recordMediaFolder: enrich.recordMediaFolder,
    sourcePath: enrich.sourcePath,
    titleAt: enrich.titleAt,
    titleHolding: holding.titleHolding,
    leaveOut: leftOut.leaveOut,
    leftOut: leftOut.leftOut,
    clearLeftOut: leftOut.clearLeftOut,
    bringBack: leftOut.bringBack,
    fillRecordsIn: fills.fillRecordsIn,
    recordFills: fills.recordFills,
    addSeries: changes.onCreated(seriesWrite.addSeries),
    addEpisode: onTitle(seriesWrite.addEpisode),
    deleteSeries: beforeTitle(seriesWrite.deleteSeries),
    removeEpisodes: onTitle(seriesWrite.removeEpisodes),
    updateSeries: onTitle(seriesWrite.updateSeries),
    setSeriesFavorite: onTitle(seriesCuration.setSeriesFavorite),
    setSeriesRating: onTitle(seriesCuration.setSeriesRating),
    getEpisodeRead: seriesReader.getEpisodeRead,
    getSeriesHome: seriesBrowse.getSeriesHome,
    getSeriesRows: seriesBrowse.getSeriesRows,
    listSeriesGenres: seriesBrowse.listSeriesGenres,
    getSeriesGenre: seriesBrowse.getSeriesGenre,
    getSeriesGenreLess: seriesBrowse.getSeriesGenreLess,
    listNextSeriesGenres: seriesBrowse.listNextSeriesGenres,
    listEpisodes: seriesReader.listEpisodes,
    getSeriesDetail: seriesReader.getSeriesDetail,
    libraryFolders: folders.libraryFolders,
    addLibraryFolder: folders.addLibraryFolder,
    removeLibraryFolder: folders.removeLibraryFolder,
    markScanned(ids, at) {
      folders.markScanned(ids, at);
      touch(ids);
    },
    sheetHash: folders.sheetHash,
    // No touch: the Library sheet writer calls it, and would write forever.
    setSheetHash: folders.setSheetHash,
    linkedVideoPaths: folders.linkedVideoPaths,
    relocateLibraryFolder(id, path) {
      folders.relocateLibraryFolder(id, path);
      touch([id]);
    },
    libraryTitles: titles.libraryTitles,
    titleCount: titles.titleCount,
    clearMovieDetails: onTitle(titles.clearMovieDetails),
    clearSeriesDetails: onTitle(titles.clearSeriesDetails),
    // Not wrapped as a title's change: no playlist is in the Library sheet.
    listPlaylists: playlists.listPlaylists,
    getPlaylist: playlists.getPlaylist,
    addPlaylist: playlists.addPlaylist,
    savePlaylistItems: playlists.savePlaylistItems,
    restorePlaylist: playlists.restorePlaylist,
    savePlaylistName: playlists.savePlaylistName,
    savePlaylistLoop: playlists.savePlaylistLoop,
    savePlaylistCursor: playlists.savePlaylistCursor,
    setPlaylistContinueRemoved: playlists.setPlaylistContinueRemoved,
    deletePlaylist: playlists.deletePlaylist,
    reset() {
      resetDatabase(db);
    },
    onChange: changes.onChange,
    unmeasuredVideos: unmeasured.unmeasuredVideos,
    recordVideoQuality: unmeasured.recordVideoQuality,
    heldArt: held.heldArt,
    unclippedTitles: clips.unclippedTitles,
    clipSourceOf: clips.clipSourceOf,
    backdropClipOf: clips.backdropClipOf,
    // Not `onTitle`: the Library sheet holds nothing of it to rewrite.
    recordBackdropClip: clips.recordBackdropClip,
    lastSync: lastSync.lastSync,
    keepLastSync: lastSync.keepLastSync,
    dropLastSync: lastSync.dropLastSync,
    close() {
      db.close();
    },
  };
}
