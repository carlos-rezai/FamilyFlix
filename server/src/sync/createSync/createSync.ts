import { randomUUID } from 'node:crypto';

import type {
  Enrichment,
  TitlePickOutcome,
} from '../../enrichment/createEnrichment/createEnrichment';
import type { DecisionFace } from '../../enrichment/decisionFace/decisionFace';
import {
  ImportBusyError,
  ProblemNotFoundError,
  type Importer,
  type ResolveForm,
  type ResolveSeriesForm,
  type ReviewOutcome,
  type ScanEnd,
} from '../../import-export/createImporter/createImporter';
import type { LibraryStorage } from '../../library';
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
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';

/** What a start came to. */
export type StartSyncOutcome =
  | { kind: 'started'; run: CurrentSync }
  /** A sync, a **Folder scan** or an import is live. */
  | { kind: 'busy' }
  /** No **Library folder** is listed. */
  | { kind: 'no-folders' };

/** What a search on a **Problem** came to: the Problem as it now stands. */
export type SearchMatchOutcome =
  | { kind: 'ok'; problem: SyncProblem }
  | { kind: 'not-found' }
  | { kind: 'refused' }
  | { kind: 'unreachable' };

export interface Sync {
  /**
   * Start a **Library sync** over every listed Library folder, linking each
   * video where it lies, and answer its first snapshot; the run goes on in
   * the background. A run waiting in the old review is let go.
   */
  start(from: StartSync): Promise<StartSyncOutcome>;
  /** The **Current sync**, live or finished, or `null` when there is none. */
  current(): CurrentSync | null;
  /** The **Last sync**: the last one that finished, or `null`. */
  last(): CurrentSync | null;
  /**
   * Stop the live sync: it is gone at once, every title already added kept,
   * and the promise resolves once the title in flight is rolled back. Nothing
   * to do when none is live.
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
  storage: Pick<LibraryStorage, 'libraryFolders' | 'getMovie' | 'getSeries'>;
  /** The one importer, so a sync, a Folder scan and an import never overlap. */
  importer: Pick<
    Importer,
    | 'scan'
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

/** A run's own copy, so a caller can never reach into the live one. */
const copyOf = (run: CurrentSync): CurrentSync => ({
  ...run,
  unreachable: [...run.unreachable],
  problems: [...run.problems],
});

/** A sync of the folders that has just started, its videos not counted yet. */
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
 * its own: one run at a time, in memory. The importer walks the folders and
 * adds what they hold, then the enrichment fills the **Sync gaps** of what was
 * added; the sync keeps how both go as one **Current sync** snapshot, and the
 * last one to finish as the **Last sync**.
 *
 * The importer's own cancel ends the sync as well: the old import screen has
 * one, and draws whatever run the importer holds.
 */
export function createSync({ storage, importer, enrichment }: SyncDeps): Sync {
  let current: CurrentSync | null = null;
  let last: CurrentSync | null = null;
  /** The second stage at work: a cancel waits for its title to stop. */
  let fetching: Promise<unknown> | null = null;

  /** The run ends here, and becomes the **Last sync**. */
  function finish(run: CurrentSync, why: DetailsSkipped | null): void {
    run.phase = 'finished';
    run.finishedAt = new Date().toISOString();
    run.currentItem = '';
    run.detailsSkipped = why;
    last = run;
  }

  /**
   * The folders are through: details for the titles added that have a **Sync
   * gap**, or the end when none has or TMDB, as `probed`, would not answer.
   */
  async function fetchDetails(
    run: CurrentSync,
    { added }: ScanEnd,
    probed: Promise<DetailsSkipped | null>
  ): Promise<void> {
    const due = enrichment.withGaps(added);
    if (due.length === 0) {
      finish(run, null);
      return;
    }
    const why = await probed;
    if (current !== run) {
      return;
    }
    if (why !== null) {
      finish(run, why);
      return;
    }
    run.phase = 'second';
    run.done = 0;
    run.total = due.length;
    const filled = enrichment.fillGaps(
      due,
      (title, done) => {
        run.currentItem = title;
        run.done = done;
      },
      (about, decision) => {
        // It disagrees with nothing, so it raises no `conflict`.
        if (decision.kind === 'conflict') return;
        run.problems.push(
          matchProblem(decision.id, decision.title, about, decision)
        );
        run.raised += 1;
      }
    );
    fetching = filled;
    const stopped = await filled;
    if (current === run) {
      if (stopped === null) {
        run.done = due.length;
      }
      finish(run, stopped);
    }
  }

  /** Whether the **Last sync** still lists the Problem. */
  const lists = (id: string): boolean =>
    last?.problems.some((problem) => problem.id === id) ?? false;

  /** Take one Problem off a run, or put what it became in its place. */
  function settle(
    run: CurrentSync,
    id: string,
    redrawn: SyncProblem | null = null
  ): void {
    run.problems = run.problems.flatMap((problem) =>
      problem.id !== id ? [problem] : redrawn === null ? [] : [redrawn]
    );
  }

  /** A press the importer answers at once: settled when it took it. */
  function pressNow(id: string, press: () => boolean): boolean {
    if (last === null || !lists(id) || !press()) {
      return false;
    }
    settle(last, id);
    return true;
  }

  /** A press on one folder, which may also find a `missing` film again. */
  async function pressFolder(
    id: string,
    press: () => Promise<ReviewOutcome>
  ): Promise<ReviewOutcome> {
    const run = last;
    if (run === null || !lists(id)) {
      return { kind: 'not-found' };
    }
    const outcome = await press();
    if (outcome.kind === 'not-found' || outcome.kind === 'refused') {
      return outcome;
    }
    settle(run, id, outcome.kind === 'redrawn' ? outcome.problem : null);
    const left = importer.current()?.problems;
    if (left !== undefined) {
      const listed = new Set(left.map((problem) => problem.id));
      run.problems = run.problems.filter(
        (problem) => problem.kind !== 'missing' || listed.has(problem.id)
      );
    }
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
      run: CurrentSync
    ) => Promise<Outcome>
  ): Promise<Outcome | { kind: 'not-found' }> {
    const run = last;
    const problem = run?.problems.find((each) => each.id === id);
    const about = problem === undefined ? null : matchedTitle(problem);
    if (run === null || problem === undefined || about === null) {
      return { kind: 'not-found' };
    }
    const outcome = await press(about, problem, run);
    const held =
      about.kind === 'series'
        ? storage.getSeries(about.id)
        : storage.getMovie(about.id);
    if (held === null) {
      settle(run, id);
      return { kind: 'not-found' };
    }
    return outcome;
  }

  /** The form's save: a Problem it settled leaves the run it was opened from. */
  async function saveForm<Title>(
    id: string,
    save: () => Promise<Title>
  ): Promise<Title> {
    const run = last;
    if (run === null || !lists(id)) {
      throw new ProblemNotFoundError(id);
    }
    const saved = await save();
    settle(run, id);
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

      const run = freshSync(from);
      const first = copyOf(run);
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
      try {
        await importer.scan(folders, false, 'link', {
          skipped: (folder) => {
            run.unreachable.push(folder.path);
          },
          reading: (folder, path) => {
            run.folderId = folder.id;
            run.currentItem = path;
          },
          counted: (videos) => {
            run.total = videos;
          },
          settled: (videos) => {
            run.done += videos;
          },
          ended: (end) => {
            if (end === null) {
              current = null;
              return;
            }
            run.currentItem = '';
            run.folderId = null;
            run.added = end.added.length;
            run.foldersChecked = end.foldersRead;
            run.raised = end.problems.length;
            // Its own list: the second stage adds to it.
            run.problems = [...end.problems];
            fetchDetails(run, end, probed).catch(() => {
              if (current === run) {
                finish(run, null);
              }
            });
          },
        });
      } catch (error) {
        if (error instanceof ImportBusyError) {
          return { kind: 'busy' };
        }
        throw error;
      }
      current = run;
      return {
        kind: 'started',
        // A missing key is known by now; TMDB's own answer comes later.
        run: { ...first, detailsSkipped: run.detailsSkipped },
      };
    },

    current: () => (current === null ? null : copyOf(current)),

    last: () => (last === null ? null : copyOf(last)),

    cancel: async () => {
      if (!isLiveSync(current)) {
        return;
      }
      current = null;
      enrichment.cancel();
      await importer.cancel();
      await fetching;
    },

    dismiss: (ids) => {
      if (last === null) {
        return null;
      }
      for (const id of ids) {
        if (lists(id)) {
          importer.dismiss(id);
          settle(last, id);
        }
      }
      return copyOf(last);
    },

    takeOutMissing: (id) => pressNow(id, () => importer.takeOutMissing(id)),

    apply: (id, choices) => pressNow(id, () => importer.apply(id, choices)),

    pick: (id, folder) => pressFolder(id, () => importer.pick(id, folder)),

    importGuessed: (id) => pressFolder(id, () => importer.importGuessed(id)),

    pickMatch: (id, tmdbId) =>
      pressMatch(id, async (about, _problem, run) => {
        const outcome = await enrichment.pickForTitle(about, tmdbId);
        if (outcome.kind === 'picked') {
          settle(run, id);
        }
        return outcome;
      }),

    searchMatch: (id, query) =>
      pressMatch(id, async (about, { title }, run) => {
        const outcome = await enrichment.searchTitle(about, query);
        if (outcome.kind !== 'ok') {
          return outcome;
        }
        const problem = matchProblem(id, title, about, outcome.face);
        settle(run, id, problem);
        return { kind: 'ok', problem };
      }),

    problem: (id) => (lists(id) ? importer.problem(id) : null),

    resolve: (id, form) => saveForm(id, () => importer.resolve(id, form)),

    resolveSeries: (id, form) =>
      saveForm(id, () => importer.resolveSeries(id, form)),

    forget: () => {
      current = null;
      last = null;
    },
  };
}
