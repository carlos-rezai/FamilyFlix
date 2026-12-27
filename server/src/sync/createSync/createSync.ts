import { randomUUID } from 'node:crypto';

import type {
  Enrichment,
  TitlePickOutcome,
} from '../../enrichment/createEnrichment/createEnrichment';
import type { DecisionFace } from '../../enrichment/decisionFace/decisionFace';
import {
  ImportBusyError,
  ImportStartError,
  ProblemNotFoundError,
  type FiledProblems,
  type Importer,
  type ResolveForm,
  type ResolveSeriesForm,
  type ReviewOutcome,
  type ScanEnd,
  type ScanWatch,
} from '../../import-export/createImporter/createImporter';
import { problemIdOf } from '../../import-export/problemIdOf/problemIdOf';
import type { LibraryStorage } from '../../library';
import {
  readLastSync,
  writeLastSync,
  type KeptSync,
} from '../lastSyncRow/lastSyncRow';
import type {
  CurrentSync,
  DetailsSkipped,
  ImportProblemDetail,
  Movie,
  Series,
  SheetChoices,
  StartSync,
  SyncProblem,
  TitleReference,
} from '@/types';
import { isLiveRun } from '@/utils/isLiveRun/isLiveRun';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';

/** What a live run is to the reader: a **Library sync** or a sheet's import. */
export type LiveRun = 'sync' | 'import';

/** The start of every sentence that refuses something for a live run. */
export const runningWords = (run: LiveRun): string =>
  run === 'sync' ? 'A sync is running.' : 'An import is running.';

/**
 * A press on a **Problem** of the **Last sync** refused because a run is live,
 * which may raise it again or not. The route answers it as `409`.
 */
export class SyncRunningError extends Error {
  constructor(run: LiveRun) {
    super(`${runningWords(run)} Try again when it finishes.`);
    this.name = 'SyncRunningError';
  }
}

/** What a start came to. */
export type StartSyncOutcome =
  | { kind: 'started'; run: CurrentSync }
  /** A sync or an import is live. */
  | { kind: 'busy' }
  /** No **Library folder** is listed. */
  | { kind: 'no-folders' }
  /** The spreadsheet is not there or cannot be read: why, in one sentence. */
  | { kind: 'refused'; error: string };

/** What a search on a **Problem** came to: the Problem as it now stands. */
export type SearchMatchOutcome =
  | { kind: 'ok'; problem: SyncProblem }
  | { kind: 'not-found' }
  | { kind: 'refused' }
  | { kind: 'unreachable' };

/**
 * Every press on a Problem works from what the **Last sync** keeps, whatever
 * run the importer holds, and rejects or throws {@link SyncRunningError} while
 * {@link Sync.running}.
 */
export interface Sync {
  /**
   * Start a **Library sync** over every listed Library folder, linking each
   * video where it lies, or an **Import from spreadsheet**, the same run over
   * a sheet's rows, which asks TMDB nothing. Answers its first snapshot; the
   * run goes on in the background. A run waiting in the old review is let go.
   */
  start(from: StartSync): Promise<StartSyncOutcome>;
  /**
   * The **Current sync**, live, finished or cancelled, or `null` when there is
   * none. A cancelled one stays until the next start, and is never kept.
   */
  current(): CurrentSync | null;
  /**
   * The **Last sync**: the last one that finished, whichever start of
   * FamilyFlix it was in, or `null`.
   */
  last(): CurrentSync | null;
  /** Whether a run is live, an import's included. */
  running(): boolean;
  /** Which run is live, whoever started it, or `null` when none is. */
  live(): LiveRun | null;
  /**
   * Stop the live sync: it is `cancelled` at once, every title already added
   * kept, and the promise resolves once the title in flight has stopped. With
   * none live, only a match being saved is stopped, its Problem kept.
   */
  cancel(): Promise<void>;
  /**
   * _Skip_: take the **Problems** named off the **Last sync**, passing over an
   * id not there, and answer the run; `null` when none has finished. The next
   * sync files again what is still true.
   */
  dismiss(ids: readonly string[]): CurrentSync | null;
  /**
   * The importer's own presses, on the **Last sync**'s Problems, each asking
   * the disk and the listed folders again and answering as the importer does.
   * A Problem settled leaves the run, one redrawn takes its place. A title
   * added here gets no details: its run is over.
   */
  takeOutMissing(id: string): boolean;
  apply(id: string, choices: SheetChoices): boolean;
  pick(id: string, folder: string): Promise<ReviewOutcome>;
  importGuessed(id: string): Promise<ReviewOutcome>;
  /**
   * The two presses on a `several` or a `none`, settled from what the Problem
   * holds and never from an enrichment run. `pickMatch` saves the details of
   * the match picked and takes the Problem off; `searchMatch` asks TMDB for a
   * title as typed and redraws the Problem in its place, `several` or `none`.
   * One whose title has been deleted is only taken off, `not-found`; any other
   * refusal leaves it as it was.
   */
  pickMatch(id: string, tmdbId: number): Promise<TitlePickOutcome>;
  searchMatch(id: string, query: string): Promise<SearchMatchOutcome>;
  /**
   * What a _Resolve_ opens the form on, for a Problem of the **Last sync**, or
   * `null` for one not there.
   */
  problem(id: string): ImportProblemDetail | null;
  /**
   * That form's save, of a film and of a show: the importer's own, rejecting
   * as it does, and with `ProblemNotFoundError` for a Problem the Last sync
   * does not list. Once the title is in, the Problem leaves the run.
   */
  resolve(id: string, form: ResolveForm): Promise<Movie>;
  resolveSeries(id: string, form: ResolveSeriesForm): Promise<Series>;
  /** Forget both runs, as a **Factory reset** forgets what they were about. */
  forget(): void;
}

export interface SyncDeps {
  storage: Pick<
    LibraryStorage,
    | 'libraryFolders'
    | 'getMovie'
    | 'getSeries'
    | 'lastSync'
    | 'keepLastSync'
    | 'dropLastSync'
  >;
  /** The one importer, so a sync and an import never overlap. */
  importer: Pick<
    Importer,
    | 'scan'
    | 'start'
    | 'cancel'
    | 'current'
    | 'dismiss'
    | 'takeOutMissing'
    | 'apply'
    | 'pick'
    | 'importGuessed'
    | 'problem'
    | 'resolve'
    | 'resolveSeries'
  >;
  /** The sync's own, never the routes': a **Fetch details** runs beside it. */
  enrichment: Pick<
    Enrichment,
    | 'probe'
    | 'withGaps'
    | 'fillGaps'
    | 'searchTitle'
    | 'pickForTitle'
    | 'cancel'
  >;
}

const SEVERAL_REASON = 'Several titles on TMDB match. Pick the right one.';
const NONE_REASON = 'Nothing on TMDB matches this title.';

/** A title TMDB could not settle, as the Problem that keeps what it answered. */
function matchProblem(
  id: string,
  title: string,
  about: TitleReference,
  face: DecisionFace
): SyncProblem {
  const held = {
    id,
    title,
    ...(about.kind === 'series'
      ? { seriesId: about.id }
      : { movieId: about.id }),
    query: face.query,
  };
  return face.kind === 'ambiguous'
    ? {
        ...held,
        kind: 'several',
        reason: SEVERAL_REASON,
        matches: face.candidates,
      }
    : { ...held, kind: 'none', reason: NONE_REASON };
}

/** The title a `several` or a `none` is about; `null` for any other kind. */
function matchedTitle(problem: SyncProblem): TitleReference | null {
  if (problem.kind !== 'several' && problem.kind !== 'none') {
    return null;
  }
  if (problem.seriesId !== undefined) {
    return { kind: 'series', id: problem.seriesId };
  }
  return problem.movieId === undefined
    ? null
    : { kind: 'movie', id: problem.movieId };
}

/** The **Last sync** the library keeps; one this version can't read is dropped. */
function keptIn(storage: SyncDeps['storage']): KeptSync | null {
  const text = storage.lastSync();
  const kept = text === null ? null : readLastSync(text);
  if (text !== null && kept === null) {
    storage.dropLastSync();
  }
  return kept;
}

/** A run's own copy, so a caller can never reach into the live one. */
const copyOf = (run: CurrentSync): CurrentSync => ({
  ...run,
  unreachable: [...run.unreachable],
  problems: [...run.problems],
});

/** A run that has just started, its videos or its rows not counted yet. */
const freshSync = ({ source }: StartSync): CurrentSync => ({
  id: randomUUID(),
  source,
  phase: 'first',
  cancelledIn: null,
  startedAt: new Date().toISOString(),
  finishedAt: null,
  done: 0,
  total: null,
  currentItem: '',
  folderId: null,
  added: 0,
  foldersChecked: 0,
  unreachable: [],
  detailsSkipped: null,
  raised: 0,
  problems: [],
});

/**
 * Compose the sync domain over the library, the importer and an enrichment of
 * its own: one run at a time, in memory, and the last one to finish kept in
 * the library too, with what its Problems need. The importer walks the folders and
 * adds what they hold, then the enrichment fills the **Sync gaps** of what was
 * added; the sync keeps how both go as one **Current sync** snapshot, and the
 * last one to finish as the **Last sync**.
 *
 * The importer's own cancel ends the sync as well: the old import screen has
 * one, and draws whatever run the importer holds.
 */
export function createSync({ storage, importer, enrichment }: SyncDeps): Sync {
  let current: CurrentSync | null = null;
  let last: KeptSync | null = keptIn(storage);
  /**
   * The second stage at work, which never rejects: a cancel waits for its
   * title to stop, and so does a start after one.
   */
  let fetching: Promise<unknown> | null = null;

  /** Write the **Last sync** as it stands; one replaced meanwhile is not. */
  function keep(kept: KeptSync): void {
    if (last === kept) {
      storage.keepLastSync(writeLastSync(kept));
    }
  }

  const live = (): LiveRun | null => {
    if (current !== null && isLiveSync(current)) {
      return current.source === 'sheet' ? 'import' : 'sync';
    }
    return isLiveRun(importer.current()) ? 'import' : null;
  };

  /** The **Last sync** for a press, which no live run takes. */
  function pressable(): KeptSync | null {
    const run = live();
    if (run !== null) {
      throw new SyncRunningError(run);
    }
    return last;
  }

  /** Whether the run still goes on: neither over nor replaced. */
  const going = (run: CurrentSync): boolean =>
    current === run && isLiveSync(run);

  /** The run stops where it is, until the next start; one over stays so. */
  function stop(run: CurrentSync): void {
    if (run.phase !== 'first' && run.phase !== 'second') {
      return;
    }
    run.cancelledIn = run.phase;
    run.phase = 'cancelled';
    run.currentItem = '';
    run.folderId = null;
  }

  /** The run ends here, and becomes the **Last sync**. */
  function finish(
    run: CurrentSync,
    { filed, recordDiffering }: ScanEnd,
    why: DetailsSkipped | null
  ): void {
    recordDiffering();
    run.phase = 'finished';
    run.finishedAt = new Date().toISOString();
    run.currentItem = '';
    run.detailsSkipped = why;
    last = { run, filed };
    keep(last);
  }

  /**
   * The folders are through: details for the titles added that have a **Sync
   * gap**, or the end when none has or TMDB, as `probed`, would not answer.
   */
  async function fetchDetails(
    run: CurrentSync,
    end: ScanEnd,
    probed: Promise<DetailsSkipped | null>
  ): Promise<void> {
    const due = enrichment.withGaps(end.added);
    if (due.length === 0) {
      finish(run, end, null);
      return;
    }
    const why = await probed;
    if (!going(run)) {
      return;
    }
    if (why !== null) {
      finish(run, end, why);
      return;
    }
    run.phase = 'second';
    run.done = 0;
    run.total = due.length;
    const filled = enrichment.fillGaps(
      due,
      (title, done) => {
        if (!going(run)) return;
        run.currentItem = title;
        run.done = done;
      },
      (about, decision) => {
        // It disagrees with nothing, so it raises no `conflict`.
        if (decision.kind === 'conflict' || !going(run)) return;
        run.problems.push(
          matchProblem(
            problemIdOf('match', about.id),
            decision.title,
            about,
            decision
          )
        );
        run.raised += 1;
      }
    );
    fetching = filled.catch(() => undefined);
    const stopped = await filled;
    if (going(run)) {
      if (stopped === null) {
        run.done = due.length;
      }
      finish(run, end, stopped);
    }
  }

  /** What the first stage comes to, onto the run's snapshot. */
  function walked(run: CurrentSync, end: ScanEnd): void {
    run.currentItem = '';
    run.folderId = null;
    run.added = end.added.length;
    run.foldersChecked = end.foldersRead;
    run.raised = end.problems.length;
    // Its own list: a sync's second stage adds to it.
    run.problems = [...end.problems];
  }

  /** What both runs keep of the walk, whatever they count. */
  const walkWatch = (
    run: CurrentSync
  ): Pick<ScanWatch, 'skipped' | 'reading'> => ({
    skipped: (folder) => {
      run.unreachable.push(folder.path);
    },
    reading: (folder, path) => {
      // An import's second stage names the title, not its folder.
      if (run.phase === 'first') {
        run.folderId = folder.id;
        run.currentItem = path;
      }
    },
  });

  /** Start the importer over the folders, for a **Library sync**. */
  async function scanFolders(
    run: CurrentSync,
    folders: ReturnType<LibraryStorage['libraryFolders']>
  ): Promise<void> {
    // Asked beside the walk, so the screen can say early that details will
    // be skipped.
    const probed = enrichment
      .probe()
      .catch((): DetailsSkipped => 'offline')
      .then((why) => {
        if (run.phase === 'first') {
          run.detailsSkipped = why;
        }
        return why;
      });
    await importer.scan(folders, false, 'link', {
      ...walkWatch(run),
      counted: (videos) => {
        run.total = videos;
      },
      settled: (videos) => {
        run.done += videos;
      },
      ended: (end) => {
        if (end === null) {
          stop(run);
          return;
        }
        walked(run, end);
        fetchDetails(run, end, probed).catch(() => {
          if (going(run)) {
            finish(run, end, null);
          }
        });
      },
    });
  }

  /**
   * Start the importer over a spreadsheet: `first` counts its rows, `second`
   * the titles to add. It fetches no details, so TMDB is not even probed.
   */
  async function readSheet(run: CurrentSync, sheetPath: string): Promise<void> {
    let rows = 0;
    let added = 0;
    await importer.start(sheetPath, false, 'link', {
      ...walkWatch(run),
      opened: (count) => {
        rows = count;
        run.sheet = { path: sheetPath, rows };
      },
      // The folders are walked, and the rows are next. Its videos are not
      // what an import counts.
      counted: () => {
        run.total = rows;
      },
      settled: () => undefined,
      rowsRead: (read) => {
        run.done = read;
      },
      adding: (titles) => {
        run.phase = 'second';
        run.done = added;
        run.total = titles;
        run.currentItem = '';
        run.folderId = null;
      },
      title: (title) => {
        if (run.phase === 'second') {
          run.currentItem = title;
        }
      },
      titleAdded: () => {
        added += 1;
        if (run.phase === 'second') {
          run.done = added;
        }
      },
      ended: (end) => {
        if (end === null) {
          stop(run);
          return;
        }
        walked(run, end);
        finish(run, end, null);
      },
    });
  }

  /** Whether the **Last sync** still lists the Problem. */
  const lists = ({ run }: KeptSync, id: string): boolean =>
    run.problems.some((problem) => problem.id === id);

  /** Take one Problem off a run, or put what it became in its place. */
  function takeOff(
    { run }: KeptSync,
    id: string,
    redrawn: SyncProblem | null = null
  ): void {
    run.problems = run.problems.flatMap((problem) =>
      problem.id !== id ? [problem] : redrawn === null ? [] : [redrawn]
    );
  }

  /** {@link takeOff}, and the run as it now stands kept. */
  function settle(
    kept: KeptSync,
    id: string,
    redrawn: SyncProblem | null = null
  ): void {
    takeOff(kept, id, redrawn);
    keep(kept);
  }

  /** A press the importer answers at once: settled when it took it. */
  function pressNow(
    id: string,
    press: (filed: FiledProblems) => boolean
  ): boolean {
    const kept = pressable();
    if (kept === null || !lists(kept, id) || !press(kept.filed)) {
      return false;
    }
    settle(kept, id);
    return true;
  }

  /** A press on one folder, which may also find a `missing` film again. */
  async function pressFolder(
    id: string,
    press: (filed: FiledProblems) => Promise<ReviewOutcome>
  ): Promise<ReviewOutcome> {
    const kept = pressable();
    if (kept === null || !lists(kept, id)) {
      return { kind: 'not-found' };
    }
    const { run, filed } = kept;
    const outcome = await press(filed);
    if (outcome.kind === 'not-found' || outcome.kind === 'refused') {
      return outcome;
    }
    const listed = new Set(filed.problems.map((problem) => problem.id));
    run.problems = run.problems.filter(
      (problem) =>
        problem.id === id ||
        problem.kind !== 'missing' ||
        listed.has(problem.id)
    );
    settle(kept, id, outcome.kind === 'redrawn' ? outcome.problem : null);
    return outcome;
  }

  /**
   * A press on a TMDB match, over the title its Problem is about: `not-found`
   * with none listed, and the Problem taken off once that title is gone.
   */
  async function pressMatch<Outcome extends { kind: string }>(
    id: string,
    press: (
      about: TitleReference,
      problem: SyncProblem,
      kept: KeptSync
    ) => Promise<Outcome>
  ): Promise<Outcome | { kind: 'not-found' }> {
    const kept = pressable();
    const problem = kept?.run.problems.find((each) => each.id === id);
    const about = problem === undefined ? null : matchedTitle(problem);
    if (kept === null || problem === undefined || about === null) {
      return { kind: 'not-found' };
    }
    const outcome = await press(about, problem, kept);
    const held =
      about.kind === 'series'
        ? storage.getSeries(about.id)
        : storage.getMovie(about.id);
    if (held === null) {
      settle(kept, id);
      return { kind: 'not-found' };
    }
    return outcome;
  }

  /** The form's save: a Problem it settled leaves the run it was opened from. */
  async function saveForm<Title>(
    id: string,
    save: (filed: FiledProblems) => Promise<Title>
  ): Promise<Title> {
    const kept = pressable();
    if (kept === null || !lists(kept, id)) {
      throw new ProblemNotFoundError(id);
    }
    const saved = await save(kept.filed);
    settle(kept, id);
    return saved;
  }

  return {
    start: async (from) => {
      const folders = storage.libraryFolders();
      if (folders.length === 0) {
        return { kind: 'no-folders' };
      }

      // The importer is free again once the walk is through; a sync is not.
      if (isLiveSync(current)) {
        return { kind: 'busy' };
      }
      // One just cancelled may still be saving a title's details; the importer
      // waits for its own rollback.
      await fetching;
      if (isLiveSync(current)) {
        return { kind: 'busy' };
      }

      const run = freshSync(from);
      const first = copyOf(run);
      try {
        await (from.source === 'sheet'
          ? readSheet(run, from.sheetPath)
          : scanFolders(run, folders));
      } catch (error) {
        if (error instanceof ImportBusyError) {
          return { kind: 'busy' };
        }
        if (error instanceof ImportStartError) {
          return { kind: 'refused', error: error.message };
        }
        throw error;
      }
      current = run;
      return {
        kind: 'started',
        // A missing key is known by now; TMDB's own answer comes later.
        run: { ...first, detailsSkipped: run.detailsSkipped, sheet: run.sheet },
      };
    },

    current: () => (current === null ? null : copyOf(current)),

    last: () => (last === null ? null : copyOf(last.run)),

    running: () => live() !== null,

    live,

    cancel: async () => {
      // Live or not: a match of the review may be being saved.
      enrichment.cancel();
      if (current !== null && isLiveSync(current)) {
        stop(current);
        await importer.cancel();
      }
      // Waited for even when an earlier cancel stopped it: an **Ordered
      // shutdown** closes the database next.
      await fetching;
    },

    dismiss: (ids) => {
      const kept = pressable();
      if (kept === null) {
        return null;
      }
      for (const id of ids) {
        if (lists(kept, id)) {
          importer.dismiss(id, kept.filed);
          takeOff(kept, id);
        }
      }
      keep(kept);
      return copyOf(kept.run);
    },

    takeOutMissing: (id) =>
      pressNow(id, (filed) => importer.takeOutMissing(id, filed)),

    apply: (id, choices) =>
      pressNow(id, (filed) => importer.apply(id, choices, filed)),

    pick: (id, folder) =>
      pressFolder(id, (filed) => importer.pick(id, folder, filed)),

    importGuessed: (id) =>
      pressFolder(id, (filed) => importer.importGuessed(id, filed)),

    pickMatch: (id, tmdbId) =>
      pressMatch(id, async (about, _problem, kept) => {
        const outcome = await enrichment.pickForTitle(about, tmdbId);
        if (outcome.kind === 'picked') {
          settle(kept, id);
        }
        return outcome;
      }),

    searchMatch: (id, query) =>
      pressMatch(id, async (about, { title }, kept) => {
        const outcome = await enrichment.searchTitle(about, query);
        if (outcome.kind !== 'ok') {
          return outcome;
        }
        const problem = matchProblem(id, title, about, outcome.face);
        settle(kept, id, problem);
        return { kind: 'ok', problem };
      }),

    problem: (id) =>
      last !== null && lists(last, id)
        ? importer.problem(id, last.filed)
        : null,

    resolve: (id, form) =>
      saveForm(id, (filed) => importer.resolve(id, form, filed)),

    resolveSeries: (id, form) =>
      saveForm(id, (filed) => importer.resolveSeries(id, form, filed)),

    forget: () => {
      current = null;
      last = null;
    },
  };
}
