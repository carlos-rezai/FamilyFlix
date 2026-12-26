import type {
  CurrentSync,
  DetailsSkipped,
  EnrichmentSummary,
  LibraryFolder,
} from '@/types';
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

/** How far a live run has got: its line, `null` until counted, and its bar. */
export interface ProgressView {
  line: string | null;
  /** The bar's percent, `0` until there is a total. */
  percent: number;
}

/** The two screens word the second stage's titles their own way. */
function progressOf(
  { phase, done, total }: CurrentSync,
  titles: 'titles' | 'new titles'
): ProgressView {
  if (total === null) return { line: null, percent: 0 };
  return {
    line:
      phase === 'second'
        ? `Details for ${count(done)} of ${count(total)} ${titles}`
        : `Checked ${count(done)} of ${count(total)} videos`,
    percent: total === 0 ? 0 : (done / total) * 100,
  };
}

/** The Sync card's bar and the line under it. */
export const cardProgress = (run: CurrentSync): ProgressView =>
  progressOf(run, 'titles');

/**
 * The Sync card's second line before a run: why none can start, or that
 * details will be skipped; `null` with neither to say.
 */
export function cardHint(
  folders: readonly Pick<LibraryFolder, 'reachable'>[],
  tmdb: Pick<EnrichmentSummary, 'keySet' | 'online'> | null
): string | null {
  if (folders.length === 0) return null;
  if (!folders.some(({ reachable }) => reachable)) {
    return folders.length === 1
      ? 'Your folder can’t be reached right now.'
      : 'None of your folders can be reached right now.';
  }
  if (tmdb === null) return null;
  if (!tmdb.keySet) {
    return 'No TMDB key, so new titles are added without details.';
  }
  return tmdb.online
    ? null
    : 'You’re offline, so new titles are added without details.';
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
  const { line, percent } = progressOf(run, 'new titles');
  const seconds = (now.getTime() - Date.parse(run.startedAt)) / MS_PER_SECOND;
  return {
    statLine: line,
    percent,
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
