import { randomUUID } from 'node:crypto';

import {
  ImportBusyError,
  type Importer,
} from '../../import-export/createImporter/createImporter';
import type { LibraryStorage } from '../../library';
import type { CurrentSync, StartSync } from '@/types';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';

/** What a start came to. */
export type StartSyncOutcome =
  | { kind: 'started'; run: CurrentSync }
  /** A sync, a **Folder scan** or an import is live. */
  | { kind: 'busy' }
  /** No **Library folder** is listed. */
  | { kind: 'no-folders' };

export interface Sync {
  /**
   * Start a **Library sync** over every listed Library folder, linking each
   * video where it lies, and answer its first snapshot; the run goes on in
   * the background. A run waiting in the old review is let go.
   */
  start(from: StartSync): Promise<StartSyncOutcome>;
  /** The **Current sync**, live or finished, or `null` when there is none. */
  current(): CurrentSync | null;
  /** The **Last sync**: the last one that finished, or `null`. */
  last(): CurrentSync | null;
  /**
   * Stop the live sync: it is gone at once, every title already added kept,
   * and the promise resolves once the title in flight is rolled back. Nothing
   * to do when none is live.
   */
  cancel(): Promise<void>;
  /** Forget both runs, as a **Factory reset** forgets what they were about. */
  forget(): void;
}

export interface SyncDeps {
  storage: Pick<LibraryStorage, 'libraryFolders'>;
  /** The one importer, so a sync, a Folder scan and an import never overlap. */
  importer: Pick<Importer, 'scan' | 'cancel'>;
}

/** A run's own copy, so a caller can never reach into the live one. */
const copyOf = (run: CurrentSync): CurrentSync => ({
  ...run,
  unreachable: [...run.unreachable],
  problems: [...run.problems],
});

/** A sync of the folders that has just started, its videos not counted yet. */
const freshSync = ({ source }: StartSync): CurrentSync => ({
  id: randomUUID(),
  source,
  phase: 'first',
  cancelledIn: null,
  startedAt: new Date().toISOString(),
  finishedAt: null,
  done: 0,
  total: null,
  currentItem: '',
  folderId: null,
  added: 0,
  foldersChecked: 0,
  unreachable: [],
  detailsSkipped: null,
  raised: 0,
  problems: [],
});

/**
 * Compose the sync domain over the library and the importer: one run at a
 * time, in memory. The importer walks the folders and adds what they hold; it
 * says how it goes, and the sync keeps that as one **Current sync** snapshot,
 * and the last one to finish as the **Last sync**.
 *
 * The importer's own cancel ends the sync as well: the old import screen has
 * one, and draws whatever run the importer holds.
 */
export function createSync({ storage, importer }: SyncDeps): Sync {
  let current: CurrentSync | null = null;
  let last: CurrentSync | null = null;

  return {
    start: async (from) => {
      const folders = storage.libraryFolders();
      if (folders.length === 0) {
        return { kind: 'no-folders' };
      }

      const run = freshSync(from);
      const first = copyOf(run);
      try {
        await importer.scan(folders, false, 'link', {
          skipped: (folder) => {
            run.unreachable.push(folder.path);
          },
          reading: (folder, path) => {
            run.folderId = folder.id;
            run.currentItem = path;
          },
          counted: (videos) => {
            run.total = videos;
          },
          settled: (videos) => {
            run.done += videos;
          },
          ended: (end) => {
            if (end === null) {
              current = null;
              return;
            }
            run.phase = 'finished';
            run.finishedAt = new Date().toISOString();
            run.currentItem = '';
            run.folderId = null;
            run.added = end.added;
            run.foldersChecked = end.foldersRead;
            run.raised = end.problems.length;
            run.problems = end.problems;
            last = run;
          },
        });
      } catch (error) {
        if (error instanceof ImportBusyError) {
          return { kind: 'busy' };
        }
        throw error;
      }
      current = run;
      return { kind: 'started', run: first };
    },

    current: () => (current === null ? null : copyOf(current)),

    last: () => (last === null ? null : copyOf(last)),

    cancel: async () => {
      if (isLiveSync(current)) {
        await importer.cancel();
      }
    },

    forget: () => {
      current = null;
      last = null;
    },
  };
}
