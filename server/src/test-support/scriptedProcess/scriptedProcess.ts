import { PassThrough } from 'node:stream';

import type { PlaybackProcess } from '../../playback/ffmpegComponent/ffmpegComponent';

/** A process of the **Playback component** that ends when a test says so. */
export interface ScriptedProcess extends PlaybackProcess {
  /** Written to, and ended, by the test. */
  stdout: PassThrough;
  /** End it with this exit code; only the first end counts. */
  exit(code: number | null): void;
  /** How many times it was killed. */
  readonly kills: number;
}

/**
 * A process that runs until a test ends it: a stdout to write to, an exit code
 * to give, and a count of its kills. A kill breaks its stdout off and ends it
 * with `null`, as a real one does, unless it is `heldOpen`: then it is gone
 * only at the next {@link ScriptedProcess.exit}.
 *
 * What a cut or a fit does is each suite's own script, written over this.
 */
export function scriptedProcess({ heldOpen = false } = {}): ScriptedProcess {
  const stdout = new PassThrough();
  let kills = 0;
  let exit: ScriptedProcess['exit'] = () => undefined;
  const exited = new Promise<number | null>((resolve) => {
    exit = resolve;
  });

  return {
    stdout,
    exited,
    exit,
    get kills() {
      return kills;
    },
    kill: () => {
      kills += 1;
      stdout.destroy();
      if (!heldOpen) {
        exit(null);
      }
    },
  };
}
