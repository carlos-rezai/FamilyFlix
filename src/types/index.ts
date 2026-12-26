/**
 * Barrel — the single entry point for the shared types, split by topic: the
 * canonical domain record, the read contracts that query it, the write
 * contracts that amend it, and the view models the frontend renders it as.
 *
 * The frontend and the `library/` repository both import from here rather than
 * redefining their own. See `docs/PRDs/01-library-core.md` and
 * `docs/design-logs/01-library-core.md`.
 *
 * Almost everything here is a type. The exceptions are the vocabularies: the
 * sorts, the export's formats, columns, path separator and filenames, the
 * fields an import's and an export's refusal can name, the import's modes and
 * its Problem kinds, the subtitle languages with their default, the
 * enrichment's fields and scopes, and the **Watch marks**. Each is an
 * `as const` list that its own union is derived from, so that the names a sort
 * or a format can have and the names it can be checked against are one
 * declaration. Both build targets import them as values.
 */
export {
  MOVIE_SORTS,
  DEFAULT_MOVIE_SORT,
  LIBRARY_TABS,
  ROW_VIEWS,
} from './browse';
export {
  EXPORT_FORMATS,
  SHEET_COLUMNS,
  SHEET_PATH_SEPARATOR,
  ROW_TYPES,
  EXPORT_NAME_PREFIX,
  EXPORT_FIELDS,
} from './export';
export {
  IMPORT_FIELDS,
  IMPORT_MODES,
  PROBLEM_KINDS,
  SCAN_SCOPES,
  SHEET_FIELDS,
} from './import';
export {
  LANGUAGE_POOL,
  DEFAULT_SUBTITLE_LANGUAGE,
  DEFAULT_AUDIO_LANGUAGE,
  DEFAULT_ULTRAWIDE_MARGINS,
  DEFAULT_TMDB_RATINGS,
  DEFAULT_QUALITY_TAGS,
  DEFAULT_HALF_STAR_BANDS,
  DEFAULT_LEAD_GENRE_ONLY,
  DEFAULT_MOVING_BACKDROP,
  DEFAULT_START_TAB,
  DEFAULT_MOVIE_ROW_VIEW,
  DEFAULT_SERIES_ROW_VIEW,
} from './settings';
export {
  ENRICH_FIELDS,
  ENRICH_FIELD_LABELS,
  ENRICH_SCOPES,
} from './enrichment';

export { VIDEO_QUALITIES } from './quality';
export type { VideoQuality } from './quality';

export type { BusyPhase } from './busy';
export type { WatchState, WatchStatus, Genre, Subtitle, Movie } from './movie';
export { WATCH_MARKS } from './series';
export type {
  Series,
  Episode,
  EpisodeWatchState,
  WatchMark,
  SeriesHomePayload,
  SeriesRow,
  SeriesRowsPayload,
  SeriesGenrePayload,
  EpisodeContinueEntry,
  SeriesDetail,
  SeasonSummary,
  NewSeries,
  NewEpisode,
  EpisodeRef,
  EpisodeRead,
  Playable,
  StoredVideo,
} from './series';
export type {
  MovieSort,
  LibraryTab,
  TitleTab,
  RowView,
  ListSort,
  MovieQuery,
  LibraryQuery,
  RatingBand,
  GenreCount,
  GenreListPayload,
  GenrePoolPayload,
  GenreQuery,
  GenrePayload,
  HomeRow,
  HomePayload,
  MovieGridPayload,
} from './browse';
export type { NewSubtitle, NewMovie, MoviePatch } from './write';
export type {
  NewPlaylist,
  Playlist,
  PlaylistArt,
  PlaylistContinueEntry,
  PlaylistCursor,
  PlaylistDetail,
  PlaylistItem,
  PlaylistItemRef,
  PlaylistItemsAnswer,
  PlaylistSummary,
  QueueEntry,
} from './playlists';
export type {
  PlaybackPath,
  PlaybackRead,
  AudioTrack,
  Cue,
  CodecKind,
  CodecSupport,
  CodecCapability,
  ComponentSource,
  PlaybackComponentInfo,
  PlaybackCapabilities,
} from './playback';
export type {
  EpisodeFormRow,
  FilmFolderRead,
  FolderArt,
  FormKind,
  MovieFormFile,
  MovieFormSubtitle,
  MovieFormValues,
  SeasonPosterSlot,
  ShowFolderEpisode,
  ShowFolderRead,
  ShowFolderVideo,
} from './form';
export type {
  ImportField,
  ImportPhase,
  ImportSource,
  LogKind,
  LogLine,
  ProblemKind,
  ImportProblem,
  CandidateFolder,
  ImportRun,
  ImportMode,
  ScanScope,
  ImportProblemDetail,
  SheetField,
  SheetDifference,
  SheetChoices,
} from './import';
export type {
  CurrentSync,
  DetailsSkipped,
  StartSync,
  SyncPhase,
  SyncProblem,
  SyncSource,
} from './sync';
export type {
  ExportFormat,
  SheetColumn,
  RowType,
  ExportSummary,
  ExportField,
  StartExport,
  ExportResult,
} from './export';
export type { PoolLanguage, Settings, StorageReport } from './settings';
export type {
  EnrichField,
  EnrichScope,
  EnrichmentSummary,
  Candidate,
  ConflictField,
  FieldConflict,
  FieldChoice,
  ConflictChoices,
  Decision,
  DecisionKind,
  EnrichmentPhase,
  EnrichmentRun,
  SeasonChoice,
  SeasonPosterChoice,
  StartEnrichment,
  TitleReference,
} from './enrichment';
export type {
  CardPreferences,
  ScoreScale,
  PosterCardMovie,
  PlaylistCardPlaylist,
  PlaylistItemRowItem,
  PlaylistRowMenuItem,
  PosterCollageTile,
  RatingSource,
  ContinueCardMovie,
  MovieDetailModel,
  SeriesPageModel,
  SeasonPageModel,
  SeasonEpisodeModel,
  SeasonCardSeason,
  EpisodeRowEpisode,
  EpisodeMenuItem,
  GenreRowModel,
  FilterOption,
} from './viewModels';
export type { LibraryFolder, LibraryFolderView } from './libraryFolders';
export { DETAILS_STATES } from './libraryTitles';
export type {
  DeleteFacts,
  DeleteSubject,
  DetailsState,
  LinkedFiles,
  LibraryMovieTitle,
  LibrarySeriesTitle,
  LibraryTitle,
  LibraryTree,
  LibraryTreeFolder,
  TitleFiles,
  TitlePick,
  TreeFile,
  TreeMode,
} from './libraryTitles';
