import type { ReactNode } from 'react';

import { SyncContext, type SyncState } from '@/App/useSync/useSync';

/** No run, and a read again that answers at once and draws nothing new. */
const NO_RUN: SyncState = {
  current: null,
  last: null,
  loading: false,
  start: () => Promise.resolve(),
  cancel: () => Promise.resolve(),
  readAgain: () => Promise.resolve(() => undefined),
};

/**
 * What a screen that leaves for the review stands inside: a **Resolve** reads
 * the sync again as it goes. For a suite about the screen, not the run, which
 * `SyncProvider` over the fake sync API is for.
 */
export function SyncAround({ children }: { children: ReactNode }) {
  return <SyncContext.Provider value={NO_RUN}>{children}</SyncContext.Provider>;
}
