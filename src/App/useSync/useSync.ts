import { createContext, useCallback, useContext } from 'react';

import type { CurrentSync, StartSync } from '@/types';

export interface SyncState {
  /** The **Current sync** as last read, or `null` when there is none. */
  current: CurrentSync | null;
  /** The **Last sync**, or `null` when none has finished. */
  last: CurrentSync | null;
  /** Until the first read answers, whether anything has run is not known. */
  loading: boolean;
  /**
   * Start a run and follow it. A sync asked for with one already live that
   * this window had not heard of follows that one instead; an **Import from
   * spreadsheet** is refused. Rejects with an `Error` whose message is the
   * sentence to draw.
   */
  start: (from: StartSync) => Promise<void>;
  /**
   * Cancel the live sync and hold the run as the server then has it: mostly
   * `cancelled`, `finished` when it ended first. Rejects with an `Error` whose
   * message is the sentence to draw.
   */
  cancel: () => Promise<void>;
  /**
   * Read both runs again, after a press on a **Problem**, and answer what puts
   * them on screen, so a row's loader can run its time first. A read that
   * fails, or that a newer one has overtaken, puts nothing there. Never rejects.
   */
  readAgain: () => Promise<() => void>;
}

/** Owned by the hook, so a consumer never pulls the provider in behind it. */
export const SyncContext = createContext<SyncState | null>(null);

/**
 * The **Library sync** off the `SyncProvider` above the route table. It throws
 * outside one, as `useSnackbar` does: a no-op would hide the wiring mistake.
 */
export function useSync(): SyncState {
  const value = useContext(SyncContext);
  if (value === null) {
    throw new Error('useSync must be used within a SyncProvider');
  }
  return value;
}

/**
 * `readAgain` alone, for the **Movie form**, which needs it only on a Resolve
 * from the sync's review and is otherwise drawn with no provider. Outside one
 * it throws when called, not when drawn.
 */
export function useReadSyncAgain(): SyncState['readAgain'] {
  const readAgain = useContext(SyncContext)?.readAgain;
  return useCallback(() => {
    if (readAgain === undefined) {
      throw new Error('useReadSyncAgain must be called within a SyncProvider');
    }
    return readAgain();
  }, [readAgain]);
}

/**
 * How many titles the **Current sync** has added so far, `0` with none, for
 * the home's **Empty home**, which reads the library again as they come in.
 * Outside a provider there is no sync to add any: the library's bodies are
 * otherwise drawn with none.
 */
export function useSyncAdded(): number {
  return useContext(SyncContext)?.current?.added ?? 0;
}
