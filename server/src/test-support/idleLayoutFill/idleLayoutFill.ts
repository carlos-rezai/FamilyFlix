import type { LayoutFill } from '../../import-export/createLayoutFill/createLayoutFill';

/**
 * A **Layout fill** that writes nothing: every title answers no file written
 * and no line, a touch is let go and a flush settles at once. For the suites
 * that compose the importer for something else and must still hand it a
 * Layout fill, leaving their Library folders as the fixture left them.
 */
export function idleLayoutFill(): LayoutFill {
  return {
    fill: () => Promise.resolve({ written: [], lines: [] }),
    touch: () => undefined,
    flush: () => Promise.resolve(),
  };
}
