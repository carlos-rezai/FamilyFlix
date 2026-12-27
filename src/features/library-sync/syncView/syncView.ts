import type {
  CurrentSync,
  DetailsSkipped,
  EnrichmentSummary,
  LibraryFolder,
  SyncSource,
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

/** What the run's screen says by what the run reads, over both its stages. */
export interface RunWords {
  heading: string;
  lede: string;
  /** Each stage's name, on the step line and, with a `…`, the status line. */
  stages: Record<'first' | 'second', string>;
  /** The running card's headline in each stage. */
  headlines: Record<'first' | 'second', string>;
  cancelled: string;
  /** The button that starts it again. */
  again: string;
}

const RUN_WORDS: Record<SyncSource, RunWords> = {
  folders: {
    heading: 'Sync library',
    lede: 'Checking your linked folders for new, changed and missing titles.',
    stages: { first: 'Checking folders', second: 'Fetching details' },
    headlines: {
      first: 'Checking your folders…',
      second: 'Fetching details…',
    },
    cancelled: 'Sync cancelled',
    again: 'Sync library',
  },
  sheet: {
    heading: 'Import from spreadsheet',
    lede: 'Adding the titles in your spreadsheet to your library.',
    stages: { first: 'Reading the spreadsheet', second: 'Adding titles' },
    headlines: {
      first: 'Reading your spreadsheet…',
      second: 'Adding titles…',
    },
    cancelled: 'Import cancelled',
    again: 'Start import',
  },
};

/** The words of a **Library sync**, or of an **Import from spreadsheet**. */
export const runWords = ({ source }: Pick<CurrentSync, 'source'>): RunWords =>
  RUN_WORDS[source];

/** The stage a run is in, the first one until it reaches the second. */
export const stageOf = ({
  phase,
}: Pick<CurrentSync, 'phase'>): 'first' | 'second' =>
  phase === 'second' ? 'second' : 'first';

/** The two stages, in order, as the step line draws them. */
export function stepsView(
  run: Pick<CurrentSync, 'source' | 'phase' | 'detailsSkipped'>
): StepView[] {
  const { first, second } = runWords(run).stages;
  const onSecond = stageOf(run) === 'second';
  return [
    onSecond
      ? { label: first, mark: '✓', state: 'done' }
      : { label: first, mark: '1', state: 'active' },
    run.detailsSkipped !== null
      ? { label: `${second} (skipped)`, mark: '–', state: 'skipped' }
      : { label: second, mark: '2', state: onSecond ? 'active' : 'waiting' },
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

/** The two screens word a sync's second stage's titles their own way. */
function progressOf(
  run: CurrentSync,
  titles: 'titles' | 'new titles'
): ProgressView {
  const { done, total } = run;
  if (total === null) return { line: null, percent: 0 };
  const reached = `${count(done)} of ${count(total)}`;
  const lines: Record<SyncSource, Record<'first' | 'second', string>> = {
    folders: {
      first: `Checked ${reached} videos`,
      second: `Details for ${reached} ${titles}`,
    },
    sheet: {
      first: `Read ${reached} rows`,
      second: `Added ${reached} titles`,
    },
  };
  return {
    line: lines[run.source][stageOf(run)],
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
   * _Read 310 of 1,240 rows_, then _Added 300 of 1,200 titles_. `null` until
   * they are counted.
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
    return `${runWords(current).stages[stageOf(current)]}…`;
  }
  const finishedAt = last?.finishedAt ?? null;
  return finishedAt === null
    ? 'Not synced yet'
    : `Last synced ${spellWhen(new Date(finishedAt), now)}`;
}

/** What the cancelled face says was kept, and what to press. */
export function cancelledLine({
  source,
  cancelledIn,
}: Pick<CurrentSync, 'source' | 'cancelledIn'>): string {
  if (source === 'sheet') {
    return 'The titles added so far were kept. Start the import again to add the rest.';
  }
  return cancelledIn === 'second'
    ? 'The new titles are in your library, some without their details. Fetch them from Manage library.'
    : 'The folders checked so far were kept. Press Sync library to start again.';
}

/** What the done face prints. */
export interface DoneView {
  headline: string;
  /**
   * How many folders were checked, and that nothing came of it when so; or how
   * many rows were read, and from which file.
   */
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
  const { sheet, added, foldersChecked, unreachable, detailsSkipped } = run;
  const notes = [
    detailsSkipped === null ? null : skippedNote(detailsSkipped, 'were'),
    unreachedNote(unreachable),
  ].filter((note) => note !== null);
  const checked = `Checked ${spellCount(foldersChecked, 'folder')}.`;
  const nothing = added === 0 && foldersChecked > 0;
  return {
    headline: syncHeadline(run),
    line:
      sheet !== undefined
        ? `Read ${spellCount(sheet.rows, 'row')} from ${sheet.path}.`
        : nothing
          ? `${checked} Nothing new or missing.`
          : checked,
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
