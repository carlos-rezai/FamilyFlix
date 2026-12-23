// @vitest-environment node
//
// Phase 4 — "Watch-state mutators (resume, mark watched/unwatched)" (issue #5).
//
// These tests exercise a REAL SQLite database through the `library/`
// repository's public `LibraryStorage` interface — `setResumePosition`,
// `markWatched`, and `markUnwatched`. The mutators return `void` (the interface
// is locked in the design log), so every assertion reads the persisted state
// back through `getMovie` / `listMovies`. Nothing is mocked: the actual UPDATE
// statements and the row→model assembly (derived status) are exercised for real,
// per the PRD's "real in-memory SQLite, not a mock" testing decision.
//
// A fresh, isolated `:memory:` database is created per test via the factory.

import { afterEach, describe, expect, it, vi } from 'vitest';

import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';

/** Fake timers are how these tests get distinct creation instants. */
afterEach(() => {
  vi.useRealTimers();
});

// --- helpers -------------------------------------------------------------------

// --- setResumePosition ---------------------------------------------------------

describe('library: setResumePosition', () => {
  it('writes the resume position (reads back through getMovie)', () => {
    const storage = freshStorage();
    const added = storage.addMovie(newMovie());
    expect(added.resumePositionSeconds).toBe(0);

    storage.setResumePosition(added.id, 742);

    expect(storage.getMovie(added.id)?.resumePositionSeconds).toBe(742);
  });

  it('updates only resume_position_seconds, leaving other fields untouched', () => {
    const storage = freshStorage();

    // Advance time between insert and the resume write so that an accidental
    // `updated_at` refresh would be detectable (it is a one-column write).
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    const added = storage.addMovie(
      newMovie({
        rating: 7,
        isFavorite: true,
        genres: ['Action'],
        subtitles: [{ path: 'en.srt', language: 'English' }],
      })
    );

    vi.setSystemTime(new Date('2026-02-02T00:00:00.000Z'));
    storage.setResumePosition(added.id, 600);

    const after = storage.getMovie(added.id);
    expect(after?.resumePositionSeconds).toBe(600);
    // Everything else is exactly as inserted...
    expect(after?.watched).toBe(false);
    expect(after?.rating).toBe(7);
    expect(after?.isFavorite).toBe(true);
    expect(after?.title).toBe('Northwind');
    expect(after?.genres.map((g) => g.name)).toEqual(['Action']);
    expect(after?.subtitles.map((s) => s.language)).toEqual(['English']);
    // ...including the timestamps — a cheap single-column write does not touch
    // updated_at.
    expect(after?.updatedAt).toBe(added.updatedAt);
  });

  it('overwrites on each call, keeping the latest position', () => {
    const storage = freshStorage();
    const added = storage.addMovie(newMovie());

    // The player reports position constantly during playback.
    storage.setResumePosition(added.id, 120);
    storage.setResumePosition(added.id, 240);
    storage.setResumePosition(added.id, 360);

    expect(storage.getMovie(added.id)?.resumePositionSeconds).toBe(360);
  });

  it("derives 'in-progress' once a positive position is written", () => {
    const storage = freshStorage();
    const added = storage.addMovie(newMovie());
    expect(added.status).toBe('unwatched');

    storage.setResumePosition(added.id, 90);

    expect(storage.getMovie(added.id)?.status).toBe('in-progress');
  });
});

// --- markWatched ---------------------------------------------------------------

describe('library: markWatched', () => {
  it('sets watched and zeroes a non-zero resume position', () => {
    const storage = freshStorage();
    const added = storage.addMovie(newMovie({ resumePositionSeconds: 600 }));
    expect(added.status).toBe('in-progress');

    storage.markWatched(added.id);

    const after = storage.getMovie(added.id);
    expect(after?.watched).toBe(true);
    expect(after?.resumePositionSeconds).toBe(0);
    expect(after?.status).toBe('watched');
  });

  it('drops the movie out of the Continue Watching (in-progress) set', () => {
    const storage = freshStorage();
    const added = storage.addMovie(newMovie({ resumePositionSeconds: 600 }));
    // It starts in the in-progress set.
    expect(
      storage
        .listMovies({ sort: 'recently-added', continueOnly: true })
        .map((m) => m.id)
    ).toContain(added.id);

    storage.markWatched(added.id);

    expect(
      storage
        .listMovies({ sort: 'recently-added', continueOnly: true })
        .map((m) => m.id)
    ).not.toContain(added.id);
  });

  it('preserves unrelated metadata (rating, favorite, title)', () => {
    const storage = freshStorage();
    const added = storage.addMovie(
      newMovie({ rating: 9, isFavorite: true, resumePositionSeconds: 300 })
    );

    storage.markWatched(added.id);

    const after = storage.getMovie(added.id);
    expect(after?.rating).toBe(9);
    expect(after?.isFavorite).toBe(true);
    expect(after?.title).toBe('Northwind');
  });
});

// --- markUnwatched -------------------------------------------------------------

describe('library: markUnwatched', () => {
  it('clears the watched flag', () => {
    const storage = freshStorage();
    const added = storage.addMovie(newMovie({ watched: true }));
    expect(added.status).toBe('watched');

    storage.markUnwatched(added.id);

    const after = storage.getMovie(added.id);
    expect(after?.watched).toBe(false);
    expect(after?.status).toBe('unwatched');
  });

  it('only flips watched — it preserves a non-zero resume position', () => {
    const storage = freshStorage();
    // A movie added watched WITH a resume position (direct add, not via
    // markWatched): unwatching must not zero the resume position.
    const added = storage.addMovie(
      newMovie({ watched: true, resumePositionSeconds: 600 })
    );

    storage.markUnwatched(added.id);

    const after = storage.getMovie(added.id);
    expect(after?.watched).toBe(false);
    expect(after?.resumePositionSeconds).toBe(600);
    expect(after?.status).toBe('in-progress');
  });
});

// --- derived status across the full transition cycle ---------------------------

describe('library: watch-state transitions (derived status)', () => {
  it('cycles unwatched → in-progress → watched → unwatched', () => {
    const storage = freshStorage();
    const { id } = storage.addMovie(newMovie());

    // unwatched at insert
    expect(storage.getMovie(id)?.status).toBe('unwatched');

    // a positive resume position → in-progress
    storage.setResumePosition(id, 500);
    expect(storage.getMovie(id)?.status).toBe('in-progress');

    // marking watched → watched (and resume zeroed)
    storage.markWatched(id);
    expect(storage.getMovie(id)?.status).toBe('watched');
    expect(storage.getMovie(id)?.resumePositionSeconds).toBe(0);

    // marking unwatched → unwatched (resume already 0 from markWatched)
    storage.markUnwatched(id);
    expect(storage.getMovie(id)?.status).toBe('unwatched');
  });
});

// --- the last-watched stamp ----------------------------------------------------

/** A fixed instant to freeze the clock at, so an asserted stamp is a value the
 *  test chose rather than one it read back from the row it is checking. */
const WATCHED_AT = '2026-03-04T21:15:00.000Z';
const LATER = '2026-03-04T21:45:00.000Z';

describe('library: the last-watched stamp', () => {
  it('is null for a movie that has never been watched', () => {
    const storage = freshStorage();

    const added = storage.addMovie(newMovie());

    expect(added.lastWatchedAt).toBeNull();
    expect(storage.getMovie(added.id)?.lastWatchedAt).toBeNull();
  });

  it('is stamped by setResumePosition with the current time, as an ISO string', () => {
    const storage = freshStorage();
    const added = storage.addMovie(newMovie());

    vi.useFakeTimers();
    vi.setSystemTime(new Date(WATCHED_AT));
    storage.setResumePosition(added.id, 742);

    const stamp = storage.getMovie(added.id)?.lastWatchedAt;
    expect(stamp).toBe(WATCHED_AT);
    // Generated in the mutator, not by SQLite's datetime('now'), which yields
    // `YYYY-MM-DD HH:MM:SS` and would violate the ISO-strings code rule.
    expect(new Date(stamp as string).toISOString()).toBe(stamp);
  });

  it('moves forward on every setResumePosition, keeping the latest', () => {
    // The player reports position constantly during playback; the shelf orders
    // by the most recent report, not the first one.
    const storage = freshStorage();
    const added = storage.addMovie(newMovie());

    vi.useFakeTimers();
    vi.setSystemTime(new Date(WATCHED_AT));
    storage.setResumePosition(added.id, 120);
    vi.setSystemTime(new Date(LATER));
    storage.setResumePosition(added.id, 1920);

    expect(storage.getMovie(added.id)?.lastWatchedAt).toBe(LATER);
  });

  it('is stamped by markWatched too — finishing a movie is watching it', () => {
    const storage = freshStorage();
    const added = storage.addMovie(newMovie({ resumePositionSeconds: 600 }));

    vi.useFakeTimers();
    vi.setSystemTime(new Date(WATCHED_AT));
    storage.markWatched(added.id);

    expect(storage.getMovie(added.id)?.lastWatchedAt).toBe(WATCHED_AT);
  });

  it('is not stamped by markUnwatched — un-marking is not watching', () => {
    const storage = freshStorage();
    const added = storage.addMovie(newMovie({ watched: true }));

    vi.useFakeTimers();
    vi.setSystemTime(new Date(WATCHED_AT));
    storage.markUnwatched(added.id);

    expect(storage.getMovie(added.id)?.lastWatchedAt).toBeNull();
  });

  it('survives markUnwatched exactly as it was, so correcting a mis-tap reshuffles nothing', () => {
    const storage = freshStorage();
    const added = storage.addMovie(newMovie());

    vi.useFakeTimers();
    vi.setSystemTime(new Date(WATCHED_AT));
    storage.markWatched(added.id);

    vi.setSystemTime(new Date(LATER));
    storage.markUnwatched(added.id);

    expect(storage.getMovie(added.id)?.lastWatchedAt).toBe(WATCHED_AT);
  });
});

// --- setContinueRemoved --------------------------------------------------------
//
// 87, Continue edit, Phase 2 (issue #816): **Removed from Continue**, one
// column of its own. No model carries the stamp, so it is read through the one
// thing it changes: what `continueOnly` lists.

describe('library: setContinueRemoved', () => {
  const WATCHED = '2026-06-01T20:00:00.000Z';
  const REMOVED = '2026-06-02T09:00:00.000Z';

  /** A film watched a while on the evening of `WATCHED`, the clock then at `REMOVED`. */
  function watchedAWhile() {
    const storage = freshStorage();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(WATCHED));
    const { id } = storage.addMovie(newMovie());
    storage.setResumePosition(id, 742);
    vi.setSystemTime(new Date(REMOVED));
    return { storage, id };
  }

  function inTheRow(storage: ReturnType<typeof freshStorage>): string[] {
    return storage
      .listMovies({ sort: 'last-watched', continueOnly: true })
      .map((movie) => movie.id);
  }

  it('stamps the film out of the row, and clears it back in', () => {
    const { storage, id } = watchedAWhile();
    expect(inTheRow(storage)).toEqual([id]);

    storage.setContinueRemoved(id, true);
    expect(inTheRow(storage)).toEqual([]);

    storage.setContinueRemoved(id, false);
    expect(inTheRow(storage)).toEqual([id]);
  });

  it('leaves the film itself as it was, stamped and cleared: Last watched at, updated_at and the Resume position', () => {
    const { storage, id } = watchedAWhile();
    const before = storage.getMovie(id);
    expect(before?.lastWatchedAt).toBe(WATCHED);
    expect(before?.resumePositionSeconds).toBe(742);

    storage.setContinueRemoved(id, true);
    expect(storage.getMovie(id)).toEqual(before);

    storage.setContinueRemoved(id, false);
    expect(storage.getMovie(id)).toEqual(before);
  });

  it('stamps only the film it is given', () => {
    const { storage, id } = watchedAWhile();
    const other = storage.addMovie(newMovie({ title: 'Ironclad' }));
    storage.setResumePosition(other.id, 300);

    storage.setContinueRemoved(id, true);

    expect(inTheRow(storage)).toEqual([other.id]);
  });
});

// --- restoreWatchState ---------------------------------------------------------
//
// 88, Watched edit, Phase 6 (issue #831): what a film's _Undo_ writes.

describe('library: restoreWatchState', () => {
  const JUNE_1 = '2020-06-01T00:00:00.000Z';

  it.each([
    [
      'in progress',
      { watched: false, resumePositionSeconds: 600, lastWatchedAt: JUNE_1 },
    ],
    [
      'never watched',
      { watched: false, resumePositionSeconds: 0, lastWatchedAt: null },
    ],
    [
      'watched, with a position kept',
      { watched: true, resumePositionSeconds: 300, lastWatchedAt: JUNE_1 },
    ],
  ])('sets a film %s exactly, the stamp included', (_label, state) => {
    const storage = freshStorage();
    const { id } = storage.addMovie(newMovie({ resumePositionSeconds: 90 }));
    storage.markWatched(id);

    storage.restoreWatchState(id, state);

    expect(storage.getMovie(id)).toMatchObject(state);
  });

  it('puts back all a mark took, on that film alone', () => {
    const storage = freshStorage();
    const { id } = storage.addMovie(newMovie());
    const other = storage.addMovie(newMovie({ title: 'Ironclad' }));
    vi.useFakeTimers();
    vi.setSystemTime(new Date(JUNE_1));
    storage.setResumePosition(id, 742);
    const before = storage.getMovie(id);
    vi.setSystemTime(new Date('2020-06-02T00:00:00.000Z'));
    storage.markWatched(id);
    storage.markWatched(other.id);
    const otherBefore = storage.getMovie(other.id);

    storage.restoreWatchState(id, {
      watched: false,
      resumePositionSeconds: 742,
      lastWatchedAt: JUNE_1,
    });

    expect(storage.getMovie(id)).toEqual(before);
    expect(storage.getMovie(other.id)).toEqual(otherBefore);
  });
});
