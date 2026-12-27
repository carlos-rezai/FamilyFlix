import { ProblemNotFoundError } from '../../import-export/createImporter/createImporter';
import type { Sync } from '../../sync/createSync/createSync';

/**
 * A **Library sync** that never runs: nothing current, no last one, and a
 * start answered as with no folder listed. For the route suites that compose
 * the router for something else and must still hand it one; `idleClipSweep`'s
 * twin.
 */
export function idleSync(): Sync {
  return {
    start: () => Promise.resolve({ kind: 'no-folders' }),
    current: () => null,
    last: () => null,
    running: () => false,
    live: () => null,
    cancel: () => Promise.resolve(),
    dismiss: () => null,
    takeOutMissing: () => false,
    apply: () => false,
    pick: () => Promise.resolve({ kind: 'not-found' }),
    importGuessed: () => Promise.resolve({ kind: 'not-found' }),
    pickMatch: () => Promise.resolve({ kind: 'not-found' }),
    searchMatch: () => Promise.resolve({ kind: 'not-found' }),
    problem: () => null,
    resolve: (id) => Promise.reject(new ProblemNotFoundError(id)),
    resolveSeries: (id) => Promise.reject(new ProblemNotFoundError(id)),
    forget: () => undefined,
  };
}
