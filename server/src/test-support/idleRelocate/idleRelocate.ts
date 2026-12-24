import type { Relocate } from '../../import-export/createRelocate/createRelocate';

/**
 * A **Relocate** that looks nowhere: every look is done at once and no folder
 * re-pointed. For the route suites that compose the router for something else
 * and must still hand it a Relocate; `idleFrameFill`'s twin.
 */
export function idleRelocate(): Relocate {
  return { lookForMoved: () => Promise.resolve() };
}
