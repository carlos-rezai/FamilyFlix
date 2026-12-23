import { useCallback, useEffect, useRef, useState } from 'react';

import type { Movie, MovieDetailModel, WatchState } from '@/types';
import { fetchMovie } from '@/api/fetchMovie/fetchMovie';
import { saveFavorite } from '@/api/saveFavorite/saveFavorite';
import { saveWatched } from '@/api/saveWatched/saveWatched';
import { toRatingUnits } from '@/utils';
import { restoreWatchState, saveRating } from '../api/api';
import { detailView } from '../detailView/detailView';
import { useOptimisticEdit } from '@/hooks/useOptimisticEdit/useOptimisticEdit';
import { useUndoNotice } from '@/hooks/useUndoNotice/useUndoNotice';
import { useTmdbRatings } from '@/App/useTmdbRatings/useTmdbRatings';

/**
 * Where the load is. Four, not three: a movie that is gone and a movie that
 * failed to load want different buttons — `not-found` offers a way back to the
 * library, and Retry on a 404 is a button that can never work.
 */
export type MovieDetailStatus = 'loading' | 'ready' | 'not-found' | 'error';

/**
 * Status and movie move together, as one value, so "ready" can never be read
 * beside a stale or absent movie — and the caller that has narrowed to `ready`
 * has the movie without a null check the state already ruled out.
 *
 * One member per status, rather than one member for the three empty ones: a
 * member holding `'loading' | 'not-found' | 'error'` only narrows to a smaller
 * union of those, never away, so the page would still be handed a nullable
 * movie after ruling all three out.
 */
type MovieDetailState =
  | { status: 'loading'; movie: null }
  | { status: 'not-found'; movie: null }
  | { status: 'error'; movie: null }
  | { status: 'ready'; movie: MovieDetailModel };

/**
 * What the hook holds: the same four members, the `ready` one carrying the
 * record the read answered rather than the model drawn from it —
 * `useSeriesRead`'s shape, so the model is drawn per render under the live
 * preference.
 */
type HeldMovie =
  | { status: 'loading'; movie: null }
  | { status: 'not-found'; movie: null }
  | { status: 'error'; movie: null }
  | { status: 'ready'; movie: Movie };

export type UseMovieDetailResult = MovieDetailState & {
  /** Re-run the load after a failure. */
  retry: () => void;
  /** Flip the watched flag, showing the new value immediately. */
  toggleWatched: () => void;
  /** Flip the favorite flag, showing the new value immediately. */
  toggleFavorite: () => void;
  /**
   * Score the movie, as a 0–100 percent, or `null` to clear it — showing the
   * new rating immediately.
   */
  rate: (percent: number | null) => void;
};

/**
 * The record marked by the movie's watched rule: watched forgets the resume
 * position — the repository's convention — and unwatched keeps it, so the
 * button must not keep offering a 52:00 the server has already discarded.
 */
function withWatched(movie: Movie, watched: boolean): Movie {
  if (watched) {
    return {
      ...movie,
      watched: true,
      resumePositionSeconds: 0,
      status: 'watched',
    };
  }
  return {
    ...movie,
    watched: false,
    status: movie.resumePositionSeconds > 0 ? 'in-progress' : 'unwatched',
  };
}

/** The record's **Watch state**: what a watched mark costs. */
function watchStateOf(movie: Movie): WatchState {
  const { watched, resumePositionSeconds, lastWatchedAt } = movie;
  return { watched, resumePositionSeconds, lastWatchedAt };
}

/** The record with its **Watch state** set to `state`, its Status following. */
function withWatchState(movie: Movie, state: WatchState): Movie {
  return {
    ...withWatched({ ...movie, ...state }, state.watched),
    resumePositionSeconds: state.resumePositionSeconds,
  };
}

/** The record with the favorite flag set. */
function withFavorite(movie: Movie, isFavorite: boolean): Movie {
  return { ...movie, isFavorite };
}

/** The record scored, or unscored — `null` is a cleared rating, not a missing one. */
function withRating(movie: Movie, rating: number | null): Movie {
  return { ...movie, rating };
}

/**
 * Loads one movie by the id in the page's URL and hands it back mapped for the
 * screen. The id is the whole input: the page renders identically from a click,
 * a reload, or a pasted deep link, because nothing arrives through navigation
 * state.
 *
 * A 404 resolves rather than rejects (see `fetchMovie`), which is what keeps
 * `not-found` distinct from `error` here — the difference the parent sees is
 * which button they are offered.
 *
 * It holds the record and draws it per render through `detailView`, under the
 * household's _Fill in ratings from TMDB_, so a flip in Settings — or the
 * preference landing after the film — redraws the page without reading it
 * again.
 *
 * It also owns the three edits this page can make — the watched tick, the
 * favorite heart and the rating — each patching the held record. All three keep
 * one bargain and `useOptimisticEdit` is where that bargain is written; what
 * each one says here is only what it writes, what that costs, and how to save
 * it. A refused save costs the edit, not the page.
 *
 * A mark that costs a **Resume position** raises an **Undo notice** once it is
 * stored. Every press of the tick takes the standing one off, and only the
 * latest may raise one: an older mark's state no longer describes the screen.
 */
export function useMovieDetail(id: string): UseMovieDetailResult {
  const [state, setState] = useState<HeldMovie>({
    status: 'loading',
    movie: null,
  });
  const [attempt, setAttempt] = useState(0);
  const tmdbRatings = useTmdbRatings();
  const { raise, retract } = useUndoNotice();
  const latestPress = useRef(0);

  useEffect(() => {
    let current = true;
    setState({ status: 'loading', movie: null });

    fetchMovie(id)
      .then((movie) => {
        if (!current) {
          return;
        }
        setState(
          movie === null
            ? { status: 'not-found', movie: null }
            : { status: 'ready', movie }
        );
      })
      .catch(() => {
        if (!current) {
          return;
        }
        setState({ status: 'error', movie: null });
      });

    // A retry that lands while an earlier load is still in flight must not have
    // the stale response overwrite it.
    return () => {
      current = false;
    };
  }, [id, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  /**
   * Edit the movie on screen, if there still is one. Every optimistic write goes
   * through here so a save that answers after the page has moved on — a retry, a
   * different movie — cannot resurrect a movie the state has already dropped.
   */
  const editMovie = useCallback((update: (movie: Movie) => Movie) => {
    setState((current) =>
      current.status === 'ready'
        ? { status: 'ready', movie: update(current.movie) }
        : current
    );
  }, []);

  const movie = state.status === 'ready' ? state.movie : null;

  /**
   * The bargain all three edits below keep. Each one says what it writes, what
   * that costs and how to save it; the reconcile and the revert live in one
   * place rather than three (see `useOptimisticEdit`).
   */
  const edit = useOptimisticEdit(movie, editMovie);

  /**
   * Leaving the film takes its _Undo_ off and silences a mark still in flight,
   * even where the page stays up for another film.
   */
  useEffect(
    () => () => {
      latestPress.current += 1;
      retract();
    },
    [id, retract]
  );

  /** Put `before` back at once and post it; refused, the mark returns. */
  const undoMark = useCallback(
    (before: WatchState) => {
      edit<WatchState, null>({
        next: before,
        capture: () => null,
        apply: withWatchState,
        // Told, not captured: `edit` holds the record from before the mark.
        restore: (current) => withWatched(current, true),
        save: (movieId, state) =>
          restoreWatchState(movieId, state).then(() => state),
      });
    },
    [edit]
  );

  /**
   * The one edit that costs more than the field it writes: marking watched also
   * spends the resume offer, so what a refused save hands back is the watch
   * state whole, not the flag. A save that never landed never discarded the
   * position.
   */
  const toggleWatched = useCallback(() => {
    if (movie === null) {
      return;
    }

    retract();
    latestPress.current += 1;
    const pressed = latestPress.current;
    const costsPosition = movie.status === 'in-progress';

    edit({
      next: !movie.watched,
      capture: watchStateOf,
      apply: withWatched,
      restore: withWatchState,
      save: async (movieId, watched) => {
        const saved = await saveWatched(movieId, watched);
        if (costsPosition && saved && pressed === latestPress.current) {
          raise(`Marked “${movie.title}” watched.`, () =>
            undoMark(watchStateOf(movie))
          );
        }
        return saved;
      },
    });
  }, [movie, edit, raise, retract, undoMark]);

  const toggleFavorite = useCallback(() => {
    if (movie === null) {
      return;
    }

    edit({
      next: !movie.isFavorite,
      capture: (current) => current.isFavorite,
      apply: withFavorite,
      restore: withFavorite,
      save: saveFavorite,
    });
  }, [movie, edit]);

  /**
   * Percent at the door, stored units from there in — the picker above knows
   * nothing about the domain, and the record and the column below both speak
   * 0–10. The route's echo is units too, so the reconcile compares units.
   */
  const rate = useCallback(
    (percent: number | null) => {
      edit({
        next: toRatingUnits(percent),
        capture: (current) => current.rating,
        apply: withRating,
        restore: withRating,
        save: saveRating,
      });
    },
    [edit]
  );

  const handlers = { retry, toggleWatched, toggleFavorite, rate };
  return state.status === 'ready'
    ? {
        status: 'ready',
        movie: detailView(state.movie, tmdbRatings),
        ...handlers,
      }
    : { status: state.status, movie: null, ...handlers };
}
