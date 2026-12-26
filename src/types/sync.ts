import type { Candidate } from './enrichment';
import type { ImportProblem } from './import';

/** What a sync reads: every linked **Library folder**. */
export type SyncSource = 'folders';

/** What `POST /api/sync` takes. */
export interface StartSync {
  source: SyncSource;
}

/** `first`: checking folders. `second`: fetching details. */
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
  /** The videos settled so far. */
  done: number;
  /** Every video found, `null` until they are counted. */
  total: number | null;
  /** The folder being read, absolute; empty once finished. */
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
