import type { SqliteDatabase } from '../../../db';

/**
 * The series' watch-tracking slice: the movie's `watch/` rules over the
 * `episodes` table — the hot resume-position write, the watched toggle on one
 * episode, and the same toggle over a whole season or a whole series. A series carries no watch
 * state of its own; it is derived from its episodes on every read. The one stamp
 * it does carry takes it out of the Continue Watching row.
 */
export interface SeriesWatch {
  /** `setResumePosition` over an **Episode**: the position, stamped. */
  setEpisodeResumePosition(id: string, seconds: number): void;
  /**
   * The **Sheet resume point** over one **Episode**: the position, with no
   * stamp, since no date is invented.
   */
  setEpisodeResumePoint(id: string, seconds: number): void;
  /**
   * The movie's watched toggle over one **Episode** — watched zeroes the resume
   * position and stamps, unwatched keeps both. Answers whether the library
   * holds it; a movie's id is not one.
   */
  setEpisodeWatched(id: string, value: boolean): boolean;
  /**
   * {@link setEpisodeWatched} over every episode of one season. Answers whether
   * the series holds that season — `false` for an unknown series, a movie's id
   * among them, or a season with no episodes.
   */
  setSeasonWatched(seriesId: string, season: number, value: boolean): boolean;
  /**
   * {@link setEpisodeWatched} over every episode of the series — the series
   * page's circle, the movie page's. Answers whether the series holds an
   * episode — `false` for an unknown series, a movie's id among them, or a
   * series with none.
   */
  setSeriesWatched(seriesId: string, value: boolean): boolean;
  /**
   * The movie's `setContinueRemoved` over a series: one stamp of the show's
   * own, its episodes untouched. Answers whether the library holds the series;
   * a movie's id is not one.
   */
  setSeriesContinueRemoved(seriesId: string, removed: boolean): boolean;
}

export function createSeriesWatch(db: SqliteDatabase): SeriesWatch {
  const updateResumePosition = db.prepare(
    'UPDATE episodes SET resume_position_seconds = ?, last_watched_at = ? WHERE id = ?'
  );
  const updateResumePoint = db.prepare(
    'UPDATE episodes SET resume_position_seconds = ? WHERE id = ?'
  );
  const updateMarkWatched = db.prepare(
    'UPDATE episodes SET watched = 1, resume_position_seconds = 0, last_watched_at = ? WHERE id = ?'
  );
  const updateMarkUnwatched = db.prepare(
    'UPDATE episodes SET watched = 0 WHERE id = ?'
  );
  const updateMarkSeasonWatched = db.prepare(
    'UPDATE episodes SET watched = 1, resume_position_seconds = 0, last_watched_at = ? WHERE series_id = ? AND season_number = ?'
  );
  const updateMarkSeasonUnwatched = db.prepare(
    'UPDATE episodes SET watched = 0 WHERE series_id = ? AND season_number = ?'
  );
  const updateMarkSeriesWatched = db.prepare(
    'UPDATE episodes SET watched = 1, resume_position_seconds = 0, last_watched_at = ? WHERE series_id = ?'
  );
  const updateMarkSeriesUnwatched = db.prepare(
    'UPDATE episodes SET watched = 0 WHERE series_id = ?'
  );
  const updateContinueRemoved = db.prepare(
    'UPDATE series SET continue_removed_at = ? WHERE id = ?'
  );

  /** The clock every stamp here is read from — an ISO string, as the movie's
   *  `watch/` generates it, never SQLite's `datetime('now')`. */
  function now(): string {
    return new Date().toISOString();
  }

  return {
    setEpisodeResumePosition: (id, seconds) => {
      updateResumePosition.run(seconds, now(), id);
    },

    setEpisodeResumePoint: (id, seconds) => {
      updateResumePoint.run(seconds, id);
    },

    // Watched forgets the resume position; unwatched keeps it and the stamp,
    // so correcting a mis-tap reshuffles nothing — the movie's rule.
    setEpisodeWatched: (id, value) =>
      (value ? updateMarkWatched.run(now(), id) : updateMarkUnwatched.run(id))
        .changes > 0,

    // A season is held only while it has an episode, so no row touched is an
    // unknown season.
    setSeasonWatched: (seriesId, season, value) =>
      (value
        ? updateMarkSeasonWatched.run(now(), seriesId, season)
        : updateMarkSeasonUnwatched.run(seriesId, season)
      ).changes > 0,

    // The season's rule a level up: no row touched is no episode to mark.
    setSeriesWatched: (seriesId, value) =>
      (value
        ? updateMarkSeriesWatched.run(now(), seriesId)
        : updateMarkSeriesUnwatched.run(seriesId)
      ).changes > 0,

    // The one column, `updated_at` left alone: the movie's rule. No watch
    // clears it, since the row's own clause compares it with Last watched at.
    setSeriesContinueRemoved: (seriesId, removed) =>
      updateContinueRemoved.run(removed ? now() : null, seriesId).changes > 0,
  };
}
