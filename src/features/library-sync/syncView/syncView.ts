import type { CurrentSync } from '@/types';
import { formatElapsed, spellCount } from '@/utils';
import { syncHeadline } from '@/utils/syncHeadline/syncHeadline';

const MS_PER_SECOND = 1000;

/** A count as the prototype prints it: `1,234`. */
const count = (n: number): string => n.toLocaleString('en-US');

/** What the running face prints, from a snapshot and the clock. */
export interface RunningView {
  /** _Checked 1,204 of 4,816 videos_, or `null` until they are counted. */
  statLine: string | null;
  /** The bar's percent, `0` until there is a total. */
  percent: number;
  /** _Elapsed 0:14_ */
  elapsed: string;
}

/** The running face's words, worked out here because no snapshot carries them. */
export function runningView(run: CurrentSync, now: Date): RunningView {
  const { done, total } = run;
  const seconds = (now.getTime() - Date.parse(run.startedAt)) / MS_PER_SECOND;
  return {
    statLine:
      total === null
        ? null
        : `Checked ${count(done)} of ${count(total)} videos`,
    percent: total === null || total === 0 ? 0 : (done / total) * 100,
    elapsed: `Elapsed ${formatElapsed(seconds)}`,
  };
}

/** What the done face prints. */
export interface DoneView {
  headline: string;
  /** How many folders were checked, and that nothing came of it when so. */
  line: string;
  /** Which folders could not be reached, or `null` when all were. */
  note: string | null;
  /** _View library_ is offered only when there is something new to view. */
  offersLibrary: boolean;
}

/** The done face's words. */
export function doneView(run: CurrentSync): DoneView {
  const { added, raised, foldersChecked, unreachable } = run;
  const checked = `Checked ${spellCount(foldersChecked, 'folder')}.`;
  const nothing = added === 0 && raised === 0 && foldersChecked > 0;
  return {
    headline: syncHeadline(run),
    line: nothing ? `${checked} Nothing new or missing.` : checked,
    note: unreachedNote(unreachable),
    offersLibrary: added > 0,
  };
}

function unreachedNote(paths: string[]): string | null {
  if (paths.length === 0) return null;
  return paths.length === 1
    ? `${paths[0]} couldn’t be reached, so it was skipped.`
    : `${count(paths.length)} folders couldn’t be reached, so they were skipped.`;
}
