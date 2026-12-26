import type { CurrentSync, DetailsSkipped } from '@/types';
import { formatElapsed, spellCount } from '@/utils';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';
import { spellWhen } from '@/utils/spellWhen/spellWhen';
import { syncHeadline } from '@/utils/syncHeadline/syncHeadline';

const MS_PER_SECOND = 1000;

/** A count as the prototype prints it: `1,234`. */
const count = (n: number): string => n.toLocaleString('en-US');

/** How a stage stands on the step line. */
export type StepState = 'done' | 'active' | 'waiting' | 'skipped';

/** One stage on the step line. */
export interface StepView {
  label: string;
  /** What its dot holds: its number, a tick, or a dash. */
  mark: string;
  state: StepState;
}

/** The two stages, in order, as the step line draws them. */
export function stepsView({
  phase,
  detailsSkipped,
}: Pick<CurrentSync, 'phase' | 'detailsSkipped'>): StepView[] {
  const fetching = phase === 'second';
  const folders = { label: 'Checking folders' };
  const details = { label: 'Fetching details' };
  return [
    fetching
      ? { ...folders, mark: '✓', state: 'done' }
      : { ...folders, mark: '1', state: 'active' },
    detailsSkipped !== null
      ? { label: `${details.label} (skipped)`, mark: '–', state: 'skipped' }
      : { ...details, mark: '2', state: fetching ? 'active' : 'waiting' },
  ];
}

/** Why details `will be` or `were` skipped, a whole sentence. */
function skippedNote(why: DetailsSkipped, verb: 'will be' | 'were'): string {
  switch (why) {
    case 'no-key':
      return `Details and posters ${verb} skipped because there is no TMDB key.`;
    case 'refused-key':
      return `TMDB refused the key. Details and posters ${verb} skipped.`;
    case 'offline':
      return `You’re offline, so details and posters ${verb} skipped.`;
  }
}

/** The running face's quiet line: that details will be skipped, or `null`. */
export function runningNote({
  detailsSkipped,
}: Pick<CurrentSync, 'detailsSkipped'>): string | null {
  return detailsSkipped === null
    ? null
    : skippedNote(detailsSkipped, 'will be');
}

/** _Add a key_ is offered when a key is what kept details from a done run. */
export function offersKey({
  detailsSkipped,
}: Pick<CurrentSync, 'detailsSkipped'>): boolean {
  return detailsSkipped === 'no-key' || detailsSkipped === 'refused-key';
}

/** What the running face prints, from a snapshot and the clock. */
export interface RunningView {
  /**
   * _Checked 1,204 of 4,816 videos_, then _Details for 2 of 4 new titles_;
   * `null` until the videos are counted.
   */
  statLine: string | null;
  /** The bar's percent, `0` until there is a total. */
  percent: number;
  /** _Elapsed 0:14_ */
  elapsed: string;
}

/** The running face's words, worked out here because no snapshot carries them. */
export function runningView(run: CurrentSync, now: Date): RunningView {
  const { phase, done, total } = run;
  const seconds = (now.getTime() - Date.parse(run.startedAt)) / MS_PER_SECOND;
  return {
    statLine:
      total === null
        ? null
        : phase === 'second'
          ? `Details for ${count(done)} of ${count(total)} new titles`
          : `Checked ${count(done)} of ${count(total)} videos`,
    percent: total === null || total === 0 ? 0 : (done / total) * 100,
    elapsed: `Elapsed ${formatElapsed(seconds)}`,
  };
}

/**
 * The status line's words, the prototype's `statusText`: what a live run is
 * at, else when the **Last sync** was.
 */
export function statusLine(
  current: CurrentSync | null,
  last: CurrentSync | null,
  now: Date
): string {
  if (current !== null && isLiveSync(current)) {
    return current.phase === 'second'
      ? 'Fetching details…'
      : 'Checking folders…';
  }
  const finishedAt = last?.finishedAt ?? null;
  return finishedAt === null
    ? 'Not synced yet'
    : `Last synced ${spellWhen(new Date(finishedAt), now)}`;
}

/** What the cancelled face says was kept, and what to press. */
export function cancelledLine({
  cancelledIn,
}: Pick<CurrentSync, 'cancelledIn'>): string {
  return cancelledIn === 'second'
    ? 'The new titles are in your library, some without their details. Fetch them from Manage library.'
    : 'The folders checked so far were kept. Press Sync library to start again.';
}

/** What the done face prints. */
export interface DoneView {
  headline: string;
  /** How many folders were checked, and that nothing came of it when so. */
  line: string;
  /**
   * Why details were skipped, then which folders could not be reached; `null`
   * with neither to say.
   */
  note: string | null;
  /** _View library_ is offered only when there is something new to view. */
  offersLibrary: boolean;
}

/**
 * The done face's words, for a run that raised nothing; the review reads its
 * `note` and `offersLibrary` too.
 */
export function doneView(run: CurrentSync): DoneView {
  const { added, foldersChecked, unreachable, detailsSkipped } = run;
  const notes = [
    detailsSkipped === null ? null : skippedNote(detailsSkipped, 'were'),
    unreachedNote(unreachable),
  ].filter((note) => note !== null);
  const checked = `Checked ${spellCount(foldersChecked, 'folder')}.`;
  const nothing = added === 0 && foldersChecked > 0;
  return {
    headline: syncHeadline(run),
    line: nothing ? `${checked} Nothing new or missing.` : checked,
    note: notes.length === 0 ? null : notes.join(' '),
    offersLibrary: added > 0,
  };
}

function unreachedNote(paths: string[]): string | null {
  if (paths.length === 0) return null;
  return paths.length === 1
    ? `${paths[0]} couldn’t be reached, so it was skipped.`
    : `${count(paths.length)} folders couldn’t be reached, so they were skipped.`;
}
