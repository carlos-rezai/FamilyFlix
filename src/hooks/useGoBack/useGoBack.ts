import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * The key React Router gives the first entry of a session — the screen was
 * opened by deep link or reload, so there is nothing behind it to go back to.
 */
const NO_HISTORY = 'default';

/**
 * Whether the session holds nothing before this entry. Asked of the place
 * React Router's browser history keeps on the entry, which a replace leaves as
 * it was; the key is a new one after every **Sideways move**. A `MemoryRouter`
 * keeps no place, so there the key answers.
 */
function isFirstEntry(key: string): boolean {
  const state = window.history.state as { idx?: number } | null;
  return state?.idx === undefined ? key === NO_HISTORY : state.idx === 0;
}

/**
 * The one Back rule in the app: step back through history, and fall back to the
 * library only when there is no history to step through.
 *
 * A step is what a parent means by Back — the browse home they had already
 * filtered and scrolled, or the genre shelf they were halfway down, returned to
 * exactly as they left it. Navigating to `/` instead would be a fresh entry:
 * filters cleared, shelf back at the top. That is why this is not the
 * prototype's `goBrowse()`.
 *
 * The fallback is for the screen with nothing behind it (deep-linked or
 * reloaded, however many **Sideways moves** were made on it), where a history
 * step would leave the parent stranded on the very screen they asked to leave,
 * looking at a dead button. A screen may name its own in place of the library:
 * the player's is its movie page, Import's is Settings. It is pushed rather
 * than replaced, so the screen it lands on has history behind it and its own
 * Back is not a dead button in turn.
 *
 * `replace` puts the fallback in the screen's own place instead: for a screen
 * that leaves by itself, which its landing's Back must never step onto again.
 *
 * A global hook rather than a feature module: `GenreLayout`'s Back pill and
 * `MoviePage`'s both call it, and the rule must not exist twice.
 */
export function useGoBack(fallback = '/', { replace = false } = {}) {
  const navigate = useNavigate();
  const { key } = useLocation();

  return useCallback(() => {
    if (isFirstEntry(key)) {
      navigate(fallback, { replace });
      return;
    }
    navigate(-1);
  }, [fallback, key, navigate, replace]);
}
