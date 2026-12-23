import type { WatchState } from '@/types';
import type { SqliteDatabase } from '../../db';

/** The watch-tracking slice: the hot resume-position write, the two
 *  watched-flag toggles that drive the Continue Watching row, the _Undo_ that
 *  puts a **Watch state** back, and the stamp that takes a film out of the
 *  row. The same rules over an episode are `series/watch`'s. */
export interface Watch {
  setResumePosition(id: string, seconds: number): void;
  markWatched(id: string): void;
  markUnwatched(id: string): void;
  /** What an _Undo_ writes: the **Watch state** exactly as given, its stamp
   *  included. */
  restoreWatchState(id: string, state: WatchState): void;
  setContinueRemoved(id: string, removed: boolean): void;
}

export function createWatch(db: SqliteDatabase): Watch {
  const updateResumePosition = db.prepare(
    'UPDATE movies SET resume_position_seconds = ?, last_watched_at = ? WHERE id = ?'
  );
  const updateMarkWatched = db.prepare(
    'UPDATE movies SET watched = 1, resume_position_seconds = 0, last_watched_at = ? WHERE id = ?'
  );
  const updateMarkUnwatched = db.prepare(
    'UPDATE movies SET watched = 0 WHERE id = ?'
  );
  const updateWatchState = db.prepare(
    'UPDATE movies SET watched = ?, resume_position_seconds = ?, last_watched_at = ? WHERE id = ?'
  );
  const updateContinueRemoved = db.prepare(
    'UPDATE movies SET continue_removed_at = ? WHERE id = ?'
  );

  /** The clock every stamp here is read from. Generated here rather than by
   *  SQLite's `datetime('now')`, which yields `YYYY-MM-DD HH:MM:SS` and would
   *  violate the ISO-strings code rule. */
  function now(): string {
    return new Date().toISOString();
  }

  function setResumePosition(id: string, seconds: number): void {
    updateResumePosition.run(seconds, now(), id);
  }

  function markWatched(id: string): void {
    updateMarkWatched.run(now(), id);
  }

  // Deliberately does not stamp: un-marking is not watching. It leaves any
  // existing stamp exactly as it was, so correcting a mis-tap reshuffles
  // nothing, and it leaves the resume position at 0 so the movie cannot
  // re-enter the Continue Watching row anyway.
  function markUnwatched(id: string): void {
    updateMarkUnwatched.run(id);
  }

  function restoreWatchState(id: string, state: WatchState): void {
    updateWatchState.run(
      state.watched ? 1 : 0,
      state.resumePositionSeconds,
      state.lastWatchedAt,
      id
    );
  }

  // The one column: removing a film from the row is neither watching it nor
  // editing it. No watch clears the stamp, since the row's own clause compares
  // it with Last watched at.
  function setContinueRemoved(id: string, removed: boolean): void {
    updateContinueRemoved.run(removed ? now() : null, id);
  }

  return {
    setResumePosition,
    markWatched,
    markUnwatched,
    restoreWatchState,
    setContinueRemoved,
  };
}
