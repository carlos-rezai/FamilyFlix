import type { ClipSweep } from '../../playback/createClipSweep/createClipSweep';

/**
 * A **Clip sweep** that cuts nothing: every start and stop is over at once.
 * For the route suites that compose the router for something else and must
 * still hand it one; `idleRelocate`'s twin.
 */
export function idleClipSweep(): ClipSweep {
  return { start: () => Promise.resolve(), stop: () => Promise.resolve() };
}
