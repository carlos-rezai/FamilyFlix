/**
 * The **Bulk import** contracts both build targets read: the **Current run**'s
 * snapshot as `GET /api/import/current` answers it, and the **Problems** the
 * **Review step** lists. See `docs/PRDs/13-bulk-import.md` and
 * `docs/design-logs/13-bulk-import.md`.
 */

/**
 * The two things the **Setup step** draws a refusal under — the sheet field
 * and the **Library folders** group: a start the route refuses before any run
 * exists answers `400 { error, field }`, and the screen draws the reason under
 * that one. An `as const` list its union is derived from, on
 * `EXPORT_FORMATS`' precedent, so a refusal's field can be checked against
 * the declaration that names it.
 */
export const IMPORT_FIELDS = ['sheet', 'folders'] as const;

/** One of the fields in {@link IMPORT_FIELDS}. */
export type ImportField = (typeof IMPORT_FIELDS)[number];

/**
 * The fields a **Sheet row** may fill on a title the library already holds,
 * or raise as a **Sheet difference** — an `as const` list on `ENRICH_FIELDS`'
 * precedent, in the order a log line and a review row name them. Title is
 * never in play; Watched only ever marks, so it is not a field here.
 */
export const SHEET_FIELDS = [
  'synopsis',
  'year',
  'genres',
  'director',
  'cast',
  'rating',
] as const;

/** One of the fields in {@link SHEET_FIELDS}. */
export type SheetField = (typeof SHEET_FIELDS)[number];

/**
 * A **Sheet difference**: a field filled on both sides that differs —
 * `FieldConflict`'s shape with `sheet` in `tmdb`'s place, both sides spelled
 * for display. `director` is labelled _Created by_ on a series.
 */
export interface SheetDifference {
  field: SheetField;
  label: string;
  mine: string;
  sheet: string;
}

/**
 * _Apply choices_' body on a `differs` Problem: each field to the side kept —
 * `sheet` writes the spreadsheet's value, `mine` keeps the library's.
 */
export type SheetChoices = Partial<Record<SheetField, 'mine' | 'sheet'>>;

/** A run over a spreadsheet, or a **Folder scan** over the Library folders. */
export type ImportSource = 'sheet' | 'folders';

/**
 * The **Import mode**: **Link** plays a found video where it lies, **Copy**
 * keeps FamilyFlix's own copy. Link first, the default.
 */
export const IMPORT_MODES = ['link', 'copy'] as const;

export type ImportMode = (typeof IMPORT_MODES)[number];

/**
 * The **Scan scope**: `new` walks only the **New folders**, `all` every
 * listed folder. New first.
 */
export const SCAN_SCOPES = ['new', 'all'] as const;

export type ScanScope = (typeof SCAN_SCOPES)[number];

/**
 * Where a run is: walking the Library folders, copying matches in, or waiting
 * on review.
 */
export type ImportPhase = 'scanning' | 'importing' | 'review';

/** How a line of the **Activity log** is drawn. */
export type LogKind =
  | 'info'
  | 'scan'
  | 'path'
  | 'success'
  | 'warning'
  | 'error';

/** One line of the **Activity log**, capped on the snapshot. */
export interface LogLine {
  text: string;
  kind: LogKind;
}

/**
 * The kinds of **Problem**, in the glossary's order: the hard ones, whose
 * title is not in the library (`off-layout` among them: a root folder the walk
 * turned away, fixed only on disk), and the soft kinds, each about a title the
 * library holds and carrying its `movieId` or `seriesId`: `several` and `none`,
 * a TMDB match only a **Library sync** files, then `missing-meta`, `differs`
 * and `missing`.
 */
export const PROBLEM_KINDS = [
  'no-folder',
  'ambiguous',
  'no-video',
  'no-row',
  'failed',
  'unplaced',
  'off-layout',
  'loose',
  'several',
  'none',
  'missing-meta',
  'differs',
  'missing',
] as const;

export type ProblemKind = (typeof PROBLEM_KINDS)[number];

/**
 * A **Candidate folder**: one folder an `ambiguous` match weighed, as the
 * **Folder picker** draws it — its absolute path, its own name and how many
 * videos it holds.
 */
export interface CandidateFolder {
  path: string;
  name: string;
  videos: number;
}

/** A row or folder the run could not settle on its own, for the **Review step**. */
export interface ImportProblem {
  id: string;
  kind: ProblemKind;
  title: string;
  reason: string;
  /** Set on a soft kind about a film: the movie already in the library. */
  movieId?: string;
  /**
   * Set on an `unplaced` Problem whose show the library holds: the series a
   * _Resolve_ joins; and on a show's `missing` Problem, the series its
   * gone episodes belong to.
   */
  seriesId?: string;
  /** Set on a `differs` Problem: its **Sheet differences**, in field order. */
  differences?: SheetDifference[];
  /** Set on an `ambiguous` Problem: every **Candidate folder** it weighed. */
  candidates?: CandidateFolder[];
  /**
   * Set on a `no-row` Problem: the title and year a **Folder scan** would give
   * its folder, spelled — `Ironwood (2018)`, or the title alone — what
   * _Import as_ imports it under.
   */
  guess?: string;
  /**
   * Set on a `missing` Problem: the press's words, _Take out of library_ for
   * a film or a show whose every episode is gone, else _Take out 1 episode_
   * or _Take out N episodes_.
   */
  takeOut?: string;
}

/**
 * The **Current run**'s snapshot. Elapsed, percent and the ETA are not on it —
 * they are derived client-side from `startedAt`, `done` and `total`, because a
 * snapshot carrying them would be a clock on the wire. `log` and `problems`
 * are always present, empty until their phases.
 */
export interface ImportRun {
  id: string;
  phase: ImportPhase;
  /** An ISO stamp, as every date in the app is. */
  startedAt: string;
  /** Folders the walk has gone through so far: every **Source folder** and every shelf above it. */
  found: number;
  /** Matches to import, known once the scan completes. */
  total: number;
  /** Matches imported so far. */
  done: number;
  /** Rows matched confidently. */
  matched: number;
  /** The folder or file being worked on, for the running step's own line. */
  currentItem: string;
  log: LogLine[];
  problems: ImportProblem[];
  /**
   * Whether _Finish_ hands off to an **Enrichment run** — the Setup step's
   * _Also fetch metadata and posters from TMDB_, carried on the run so a
   * re-attached screen still knows it. The import itself asks TMDB nothing.
   */
  enrich: boolean;
  /**
   * What the run reads: a spreadsheet over the listed **Library folders**, or
   * the folders alone — a **Folder scan**. The screen reads it for its heading
   * alone.
   */
  source: ImportSource;
  /**
   * The run's **Import mode**, `enrich`'s precedent: every found video the run
   * imports follows it.
   */
  mode: ImportMode;
}

/**
 * What Resolve prefills the **Movie form** from: the Problem as the snapshot
 * lists it — an `ambiguous` one's **Candidate folders** among it — and what
 * the run knew when it filed it.
 */
export interface ImportProblemDetail extends ImportProblem {
  row: {
    title: string;
    year?: number;
    genres: string[];
    director?: string;
    cast?: string[];
    synopsis?: string;
    rating?: number;
  };
  /** The **Source folder** the problem is about, when there is one. */
  folder?: string;
  /**
   * The **Found files** under the folder, as absolute paths under its
   * **Library folder**.
   */
  files: {
    video?: string;
    /**
     * Every video, in name order: a film's **Found-file choice**, a show's
     * Unplaced videos. Empty when there is no folder.
     */
    videos: string[];
    poster?: string;
    backdrop?: string;
    subtitles: { path: string; language: string }[];
  };
}
