import { useState } from 'react';

import { useSnackbar } from '@/App/useSnackbar/useSnackbar';
import { useSync } from '@/App/useSync/useSync';
import { dismissSyncProblems } from '@/api/dismissSyncProblems/dismissSyncProblems';
import { useDelayedBusy } from '@/hooks/useDelayedBusy/useDelayedBusy';
import { useDelayedBusyByKey } from '@/hooks/useDelayedBusyByKey/useDelayedBusyByKey';
import type { BusyPhase, SheetChoices } from '@/types';
import {
  applyChoices,
  importAllGuessed,
  importProblem,
  pickFolder,
  pickMatch,
  searchMatch,
  takeOutProblem,
} from '../api/api';

/** Why the last press was refused: on one row, or on many at once (`null`). */
interface Refusal {
  id: string | null;
  sentence: string;
}

export interface SyncReviewState {
  /** One **Problem**'s phase on the **Loader timing**. */
  rowPhase: (id: string) => BusyPhase;
  /** Why the row's last press was refused, until the next press. */
  rowRefusal: (id: string) => string | null;
  skip: (id: string) => void;
  takeOut: (id: string) => void;
  importAs: (id: string) => void;
  apply: (id: string, choices: SheetChoices) => void;
  pick: (id: string, folder: string) => void;
  /** A TMDB match pressed: saved, it raises _Match saved._ */
  pickMatch: (id: string, tmdbId: number) => void;
  search: (id: string, query: string) => void;
  /** Whether the row's last search found nothing, until `editSearch`. */
  foundNothing: (id: string) => boolean;
  editSearch: (id: string) => void;
  /**
   * _Skip all_ and _Keep all mine_, from the button named `from`; one bulk
   * press runs at a time.
   */
  skipMany: (from: string, ids: string[]) => void;
  /** The phase of the _Skip all_ named `from`. */
  skipPhase: (from: string) => BusyPhase;
  importMany: (ids: string[]) => void;
  importPhase: BusyPhase;
  /** Why the last bulk press was refused, until the next press. */
  bulkRefusal: string | null;
}

/**
 * The presses on the **Last sync**'s **Problems**. Each is posted, then the
 * run is read again and drawn once the press's loader has run its time; the
 * server alone says which rows are left. A refusal is kept as its sentence.
 */
export function useSyncReview(): SyncReviewState {
  const { readAgain } = useSync();
  const { notify } = useSnackbar();
  const { phaseOf, run: runRow, cover } = useDelayedBusyByKey();
  const { phase: skipping, run: runSkip } = useDelayedBusy();
  const { phase: importPhase, run: runImport } = useDelayedBusy();
  const [skipFrom, setSkipFrom] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [missed, setMissed] = useState<ReadonlySet<string>>(() => new Set());

  const markMissed = (id: string, nothing: boolean): void =>
    setMissed((was) => {
      if (was.has(id) === nothing) return was;
      const next = new Set(was);
      if (nothing) next.add(id);
      else next.delete(id);
      return next;
    });

  /**
   * One press sent on its loader, then drawn and its answer handed to `drawn`,
   * or its refusal kept.
   */
  const send = async <Answer>(
    id: string | null,
    timed: (work: () => Promise<() => void>) => Promise<() => void>,
    press: () => Promise<Answer>,
    drawn?: (answer: Answer) => void
  ): Promise<void> => {
    setRefusal(null);
    try {
      const draw = await timed(async () => {
        const answer = await press();
        const drawRun = await readAgain();
        return () => {
          drawRun();
          drawn?.(answer);
        };
      });
      draw();
    } catch (error) {
      setRefusal({
        id,
        sentence: error instanceof Error ? error.message : String(error),
      });
    }
  };

  const onRow = <Answer>(
    id: string,
    press: () => Promise<Answer>,
    drawn?: (answer: Answer) => void
  ): void => void send(id, (work) => runRow(id, work), press, drawn);

  const bulkBusy = skipping !== 'idle' || importPhase !== 'idle';

  return {
    rowPhase: phaseOf,
    rowRefusal: (id) => (refusal?.id === id ? refusal.sentence : null),
    skip: (id) => onRow(id, () => dismissSyncProblems([id])),
    takeOut: (id) => onRow(id, () => takeOutProblem(id)),
    importAs: (id) => onRow(id, () => importProblem(id)),
    apply: (id, choices) => onRow(id, () => applyChoices(id, choices)),
    pick: (id, folder) => onRow(id, () => pickFolder(id, folder)),
    pickMatch: (id, tmdbId) =>
      onRow(
        id,
        () => pickMatch(id, tmdbId),
        (saved) => {
          if (saved) notify({ variant: 'success', message: 'Match saved.' });
        }
      ),
    search: (id, query) => {
      // Taken back first, so finding nothing again is announced again.
      markMissed(id, false);
      onRow(
        id,
        () => searchMatch(id, query),
        (problem) => markMissed(id, problem?.kind === 'none')
      );
    },
    foundNothing: (id) => missed.has(id),
    editSearch: (id) => markMissed(id, false),
    skipMany: (from, ids) => {
      if (bulkBusy) return;
      setSkipFrom(from);
      void send(
        null,
        (work) => cover(ids, () => runSkip(work)),
        () => dismissSyncProblems(ids)
      );
    },
    skipPhase: (from) => (skipFrom === from ? skipping : 'idle'),
    importMany: (ids) => {
      if (bulkBusy) return;
      void send(
        null,
        (work) => cover(ids, () => runImport(work)),
        () => importAllGuessed(ids)
      );
    },
    importPhase,
    bulkRefusal: refusal?.id === null ? refusal.sentence : null,
  };
}
