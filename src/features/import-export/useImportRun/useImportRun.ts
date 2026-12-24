import { useCallback, useEffect, useRef, useState } from 'react';

import { dismissProblem } from '@/api/dismissProblem/dismissProblem';
import { useDelayedBusy } from '@/hooks/useDelayedBusy/useDelayedBusy';
import { useDelayedBusyByKey } from '@/hooks/useDelayedBusyByKey/useDelayedBusyByKey';
import type {
  BusyPhase,
  ImportMode,
  ImportProblem,
  ImportRun,
  SheetChoices,
} from '@/types';
import { isLiveRun } from '@/utils';
import {
  applySheetChoices,
  cancelImport,
  dismissProblems,
  fetchCurrentImport,
  ImportBusyError,
  importGuessed,
  importManyGuessed,
  pickCandidateFolder,
  startImport,
  takeOutMissing,
} from '../api/api';

/** How often the **Current run** is read while it is still going. */
const POLL_INTERVAL_MS = 500;

export interface ImportRunState {
  /** The **Current run** as last read — `null` when there is none. */
  run: ImportRun | null;
  /**
   * Whether the read made on mount has yet to answer. Until it has, the hook
   * does not know whether a run exists, and a screen that offered the setup
   * fields on a guess would be offering them while a run exists.
   */
  attaching: boolean;
  /**
   * Start a run over the two paths and hold the snapshot the start answered.
   * A `409` — a run already exists — is answered by reading that run and
   * holding it instead, so the start settles on exactly what the screen
   * should be showing. Rejects as `startImport` does otherwise — an
   * `ImportRefusedError` names the field — so the caller can draw the reason
   * where it belongs. `enrich` travels on the run as `ImportRun.enrich`.
   */
  start: (
    sheetPath: string,
    enrich: boolean,
    mode: ImportMode
  ) => Promise<void>;
  /**
   * The start's phase on the **Loader timing**, the whole of `start`: the
   * post and, after a `409`, the read that follows it.
   */
  starting: BusyPhase;
  /** _Cancel import_: discard the run, and let it go from the screen. */
  cancel: () => Promise<void>;
  /**
   * _Skip_ on a **Problem**: dismiss it, and take its row off the snapshot
   * once the route has answered — on a `404` as on the `204`, because both
   * mean the problem is not there. Rejects as `dismissProblem` does when the
   * dismiss could not be made, and the row stays for another press.
   */
  skip: (id: string) => Promise<void>;
  /**
   * _Skip all_ and _Keep all mine_: dismiss every id at once, and hold the
   * route's echo — the whole snapshot — as the run. Rejects when the dismiss
   * could not be made; the run stays as it was.
   */
  skipMany: (ids: string[]) => Promise<void>;
  /** _Skip all_'s and _Keep all mine_'s phase on the **Loader timing**. */
  skippingAll: BusyPhase;
  /**
   * _Import all as guessed_: import every `no-row` id at once under the run's
   * **Import mode**, and hold the route's echo — the whole snapshot, a row
   * that could not settle redrawn in it — as the run. Rejects when the post
   * could not be made; the run stays as it was.
   */
  importManyAsGuessed: (ids: string[]) => Promise<void>;
  /** _Import all as guessed_'s phase on the **Loader timing**. */
  importingAll: BusyPhase;
  /**
   * _Apply choices_ on a `differs` **Problem**: post the choices, and take its
   * row off once the route has answered — on a `404` as on the `204`, as
   * `skip` does. Rejects when the apply could not be made; the row stays.
   */
  apply: (id: string, choices: SheetChoices) => Promise<void>;
  /**
   * A press on an `ambiguous` **Problem**'s **Folder picker**: post the
   * folder, and take the row off on a `204` or a `404`, or redraw it in
   * place from a `200`'s Problem. The `missing` row of a film it found again
   * goes with it. Rejects otherwise; the row stays.
   */
  pick: (id: string, folder: string) => Promise<void>;
  /**
   * _Import as_ on a `no-row` **Problem**: post it, and settle the row as
   * `pick` does — off on a `204` or a `404`, redrawn in place from a `200`.
   * The `missing` row of a film it found again goes with it. Rejects
   * otherwise; the row stays.
   */
  importAsGuessed: (id: string) => Promise<void>;
  /**
   * _Take out of library_ on a `missing` **Problem**: post it, and take the
   * row off on the `204`. A `404` does nothing. Rejects otherwise; the row
   * stays.
   */
  takeOut: (id: string) => Promise<void>;
  /**
   * **Problem** row `id`'s phase on the **Loader timing** while its press
   * (_Import as_, a picked folder, _Take out_, _Apply choices_, _Skip_) is
   * sent; `waiting` for a row a running bulk press covers; `idle` for a row
   * with nothing sent. The row settles only once the hold is out.
   */
  rowPhase: (id: string) => BusyPhase;
}

/**
 * `current` without the `missing` rows that `after`, a later read of the same
 * run, no longer lists: their films were **Found again**. Nothing is ever put
 * back, since another press may have settled a row since that read.
 */
function withoutFound(
  current: ImportRun | null,
  after: ImportRun
): ImportRun | null {
  if (current?.id !== after.id) {
    return current;
  }
  const listed = new Set(after.problems.map((problem) => problem.id));
  return {
    ...current,
    problems: current.problems.filter(
      (problem) => problem.kind !== 'missing' || listed.has(problem.id)
    ),
  };
}

/**
 * The **Run hook** — what holds the **Current run** on the screen.
 *
 * Transport is polling: `GET /api/import/current` every 500 ms while the
 * phase is scanning or importing, and not once more once the run is in the
 * **Review step** — a hook that kept polling in review would be a request
 * every half second for as long as the maintainer reads the list. The same
 * endpoint is read once on mount, which is the re-attach: leaving the screen
 * and returning, reloading, or arriving with a run already going all show
 * the running step, and a `404` shows setup.
 *
 * Every read applies only if nothing has moved the run on since it was sent:
 * a poll that lands after a cancel, or after the screen was left, must not
 * put a snapshot back.
 *
 * A skip in review edits the snapshot in place rather than reading it again:
 * the run is not polled in review, and the route's answer already says the
 * problem is gone. An _Import as_ beside a `missing` row is the one press that
 * reads the run again, once: it may have found that row's film.
 *
 * Every write runs on the **Loader timing** (log 69). A **Problem** row's
 * press runs under its id on `useDelayedBusyByKey`, answered as
 * `rowPhase(id)`; the row leaves only once the hold is out, and a refusal
 * settles it back to `idle` with the run unchanged. _Start import_, _Skip
 * all_ (and _Keep all mine_) and _Import all as guessed_ each sit on their
 * own `useDelayedBusy`, answered as `starting`, `skippingAll` and
 * `importingAll`.
 */
export function useImportRun(): ImportRunState {
  const [run, setRun] = useState<ImportRun | null>(null);
  const [attaching, setAttaching] = useState(true);
  /** Bumped by every start and cancel, so a read from before either is stale. */
  const generation = useRef(0);

  useEffect(() => {
    let left = false;
    const at = generation.current;
    void fetchCurrentImport()
      .then((current) => {
        if (!left && at === generation.current) {
          setRun(current);
        }
      })
      .catch(() => {
        // Nothing could be read: the screen has no run to show, and the
        // maintainer can still start one.
      })
      .finally(() => {
        if (!left) {
          setAttaching(false);
        }
      });
    return () => {
      left = true;
    };
  }, []);

  const { phase: starting, run: runStart } = useDelayedBusy();
  const start = useCallback(
    async (sheetPath: string, enrich: boolean, mode: ImportMode) => {
      generation.current += 1;
      const held = await runStart(async () => {
        try {
          return await startImport(sheetPath, enrich, mode);
        } catch (error) {
          if (!(error instanceof ImportBusyError)) {
            throw error;
          }
          return fetchCurrentImport();
        }
      });
      setRun(held);
    },
    [runStart]
  );

  const cancel = useCallback(async () => {
    generation.current += 1;
    await cancelImport();
    setRun(null);
  }, []);

  /** One **Problem** taken off the snapshot, the rest of it as it was. */
  const takeOff = useCallback((id: string) => {
    setRun((current) =>
      current === null
        ? current
        : {
            ...current,
            problems: current.problems.filter((problem) => problem.id !== id),
          }
    );
  }, []);

  const { phaseOf: rowPhase, run: runRow, cover } = useDelayedBusyByKey();
  const { phase: skippingAll, run: runSkipAll } = useDelayedBusy();
  const { phase: importingAll, run: runImportAll } = useDelayedBusy();

  const skip = useCallback(
    async (id: string) => {
      await runRow(id, () => dismissProblem(id));
      takeOff(id);
    },
    [runRow, takeOff]
  );

  const skipMany = useCallback(
    (ids: string[]) =>
      cover(ids, async () =>
        setRun(await runSkipAll(() => dismissProblems(ids)))
      ),
    [cover, runSkipAll]
  );

  const importManyAsGuessed = useCallback(
    (ids: string[]) =>
      cover(ids, async () =>
        setRun(await runImportAll(() => importManyGuessed(ids)))
      ),
    [cover, runImportAll]
  );

  const apply = useCallback(
    async (id: string, choices: SheetChoices) => {
      await runRow(id, () => applySheetChoices(id, choices));
      takeOff(id);
    },
    [runRow, takeOff]
  );

  /**
   * A review press's answer on the snapshot — {@link takeOff}'s twin: the row
   * redrawn in its own place as the route answered it, or taken off for
   * `null`.
   */
  const settle = useCallback(
    (id: string, redrawn: ImportProblem | null) => {
      if (redrawn === null) {
        takeOff(id);
        return;
      }
      setRun((current) =>
        current === null
          ? current
          : {
              ...current,
              problems: current.problems.map((problem) =>
                problem.id === id ? redrawn : problem
              ),
            }
      );
    },
    [takeOff]
  );

  const missingListed =
    run?.problems.some((problem) => problem.kind === 'missing') ?? false;
  /**
   * A press that settles one folder: the row settled as the route answered
   * it, and the `missing` rows of films it found again taken off with it.
   */
  const settleFolder = useCallback(
    async (id: string, press: () => Promise<ImportProblem | null>) => {
      const { redrawn, after } = await runRow(id, async () => {
        const redrawn = await press();
        // Only a held film is Found again: off the list, or its `differs`.
        // A read that fails leaves the `missing` rows as they are.
        const after =
          missingListed && (redrawn === null || redrawn.kind === 'differs')
            ? await fetchCurrentImport().catch(() => null)
            : null;
        return { redrawn, after };
      });
      settle(id, redrawn);
      if (after !== null) {
        setRun((current) => withoutFound(current, after));
      }
    },
    [runRow, settle, missingListed]
  );

  const pick = useCallback(
    (id: string, folder: string) =>
      settleFolder(id, () => pickCandidateFolder(id, folder)),
    [settleFolder]
  );

  const importAsGuessed = useCallback(
    (id: string) => settleFolder(id, () => importGuessed(id)),
    [settleFolder]
  );

  const takeOut = useCallback(
    async (id: string) => {
      if ((await runRow(id, () => takeOutMissing(id))) !== null) {
        takeOff(id);
      }
    },
    [runRow, takeOff]
  );

  const live = isLiveRun(run);
  useEffect(() => {
    if (!live) {
      return undefined;
    }

    let stopped = false;
    const timer = setInterval(async () => {
      const at = generation.current;
      try {
        const next = await fetchCurrentImport();
        // A poll that lands after the screen was left, after a cancel, or
        // after a later poll already moved the run on, must not put a stale
        // snapshot back.
        if (!stopped && at === generation.current) {
          setRun(next);
        }
      } catch {
        // One missed poll is nothing: the next one is half a second away, and
        // the snapshot on screen is still the last one that was read.
      }
    }, POLL_INTERVAL_MS);

    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [live]);

  return {
    run,
    attaching,
    start,
    starting,
    cancel,
    skip,
    skipMany,
    skippingAll,
    importManyAsGuessed,
    importingAll,
    apply,
    pick,
    importAsGuessed,
    takeOut,
    rowPhase,
  };
}
