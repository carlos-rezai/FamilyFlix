import type { Candidate } from './enrichment';
import type { ImportProblem } from './import';

/**
 * What `POST /api/sync` takes: a **Library sync** over every linked **Library
 * folder**, or an **Import from spreadsheet** of the file at a path.
 */
export type StartSync =
  | { source: 'folders' }
  | { source: 'sheet'; sheetPath: string };

/** What a run reads. */
export type SyncSource = StartSync['source'];

/**
 * `first`: checking folders, or reading the spreadsheet. `second`: fetching
 * details, or adding titles.
 */
export type SyncPhase = 'first' | 'second' | 'cancelled' | 'finished';

/** Why details were not fetched; `null` when they were, or none were due. */
export type DetailsSkipped = 'no-key' | 'refused-key' | 'offline';

/** A **Problem** a sync files: an import's, or a match TMDB left to settle. */
export interface SyncProblem extends ImportProblem {
  /** Set on `several`: a card each. */
  matches?: Candidate[];
  /** Set on `several` and `none`: what TMDB was last asked. */
  query?: string;
}

/**
 * The **Current sync**'s snapshot, and the **Last sync**'s. Elapsed and percent
 * are not on it: the client works them out, as it does an import's.
 */
export interface CurrentSync {
  id: string;
  source: SyncSource;
  phase: SyncPhase;
  /** The stage a cancel stopped; `null` until then. */
  cancelledIn: 'first' | 'second' | null;
  /** An ISO stamp, as every date in the app is. */
  startedAt: string;
  finishedAt: string | null;
  /** On an **Import from spreadsheet** alone: its file and how many rows it has. */
  sheet?: { path: string; rows: number };
  /**
   * How far the stage is: the videos settled, then the titles whose details
   * are fetched; on an import the rows read, then the titles added.
   */
  done: number;
  /** Every one of those there is, `null` until they are counted. */
  total: number | null;
  /**
   * The folder being read, absolute, or the title of the second stage; empty
   * once finished.
   */
  currentItem: string;
  /** The **Library folder** being read, by id; `null` when none is. */
  folderId: string | null;
  /** The titles added; a held show's new episodes are not one. */
  added: number;
  /** How many Library folders were read. */
  foldersChecked: number;
  /** The paths of the Library folders that could not be. */
  unreachable: string[];
  detailsSkipped: DetailsSkipped | null;
  /** How many **Problems** it ended with. */
  raised: number;
  problems: SyncProblem[];
}
