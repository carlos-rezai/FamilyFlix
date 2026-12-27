/**
 * The **Bulk import** contracts: the **Current run**'s snapshot, the
 * **Problems** the **Review step** lists, and the lines of a Fetch details'
 * **Activity log**. See `docs/PRDs/13-bulk-import.md` and
 * `docs/design-logs/13-bulk-import.md`.
 */

/**
 * The fields a **Sheet row** may fill on a title the library already holds,
 * or raise as a **Sheet difference** — an `as const` list on `ENRICH_FIELDS`'
 * precedent, in the order a review row names them. Title is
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
 * The **Current run**'s snapshot, which only the server reads: a **Library
 * sync** keeps its own of what the run tells it. `problems` is always present,
 * empty until its phase.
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
  problems: ImportProblem[];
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
