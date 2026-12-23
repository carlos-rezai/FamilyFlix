import type { WatchMark, WatchState, WatchStatus } from '@/types';

/** A **Movie** or an **Episode**, as far as these rules read one. */
type Watchable = WatchState & { status: WatchStatus };

/**
 * Pure: the **Status** the two stored facts make.
 *
 * The same rule exists in SQL as `IN_PROGRESS` in `library/browse/`, which is
 * what narrows the Continue Watching row and ranks `unwatched-first`.
 * Deliberately two implementations: that one chooses which rows the database
 * returns, this one labels a record already in hand. Change one and check the
 * other.
 */
export function deriveStatus(
  watched: boolean,
  resumePositionSeconds: number
): WatchStatus {
  if (watched) {
    return 'watched';
  }
  return resumePositionSeconds > 0 ? 'in-progress' : 'unwatched';
}

/**
 * Pure: whether a **Watch mark** would change `state`. A second viewing,
 * **Watched** with a **Resume position**, is already watched, so marking it
 * again costs it nothing.
 */
export function altersWatchState(state: WatchState, as: WatchMark): boolean {
  switch (as) {
    case 'watched':
      return !state.watched;
    case 'unwatched':
      return state.watched;
    case 'reset':
      return state.watched || state.resumePositionSeconds > 0;
  }
}

/**
 * Pure: the record after a **Watch mark**: `watched` forgets the **Resume
 * position**, `unwatched` keeps it, `reset` clears it. **Last watched at** is
 * left alone, since only a write stamps.
 */
export function withWatchMark<T extends Watchable>(
  record: T,
  as: WatchMark
): T {
  const watched = as === 'watched';
  const resumePositionSeconds =
    as === 'unwatched' ? record.resumePositionSeconds : 0;
  return {
    ...record,
    watched,
    resumePositionSeconds,
    status: deriveStatus(watched, resumePositionSeconds),
  };
}

/** Pure: a record's **Watch state**, what a mark costs and _Undo_ gives back. */
export function watchStateOf(record: WatchState): WatchState {
  const { watched, resumePositionSeconds, lastWatchedAt } = record;
  return { watched, resumePositionSeconds, lastWatchedAt };
}

/** Pure: the record with its **Watch state** set exactly, its Status following. */
export function withWatchState<T extends Watchable>(
  record: T,
  state: WatchState
): T {
  return {
    ...record,
    ...watchStateOf(state),
    status: deriveStatus(state.watched, state.resumePositionSeconds),
  };
}
