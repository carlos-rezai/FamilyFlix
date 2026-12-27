import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  UNSAFE_NavigationContext as NavigationContext,
  useLocation,
} from 'react-router-dom';

import type { EpisodeFormRow, MovieFormValues, MovieFormVideo } from '@/types';
import type { SeasonPosterContents } from '../useSeasonPosters/useSeasonPosters';

/** What the **Movie form** holds unsaved: every value and every picked file. */
export interface FormDraft {
  values: MovieFormValues;
  episodes: readonly EpisodeFormRow[];
  seasonPosters: SeasonPosterContents;
  /** The video the ✕ last took out, which a refused pick puts back. */
  removedVideo: MovieFormVideo | null;
  /** Whether each **Video refusal** stands, until the next pick or a Remove. */
  videoRefused: boolean;
  episodeRefused: boolean;
}

export interface FormMemory {
  /** The draft this history entry was left with, or `null` on a new one. */
  held: FormDraft | null;
  /** Holds the form as it now is; does nothing once forgotten. */
  keep: (draft: FormDraft) => void;
  /** A save or a cancel: the draft goes, and no later `keep` brings it back. */
  forget: () => void;
}

/**
 * How many drafts are held at once, the longest untouched let go first: an
 * entry left ahead of a new visit can never be returned to, and says nothing.
 */
export const DRAFTS_HELD = 10;

/**
 * Each router's drafts by `location.key`, as `useTreeMemory` keeps the tree:
 * in memory alone, because no storage can hold a picked `File`.
 */
const memories = new WeakMap<object, Map<string, FormDraft>>();

/** What both of React Router's histories say beyond its `Navigator` type. */
interface HistoryNow {
  action: string;
  location: { key: string };
}

/** The entry's place in the browser's history; a `MemoryRouter` keeps none. */
const place = (): number | null =>
  (window.history.state as { idx?: number } | null)?.idx ?? null;

/**
 * The **Form memory** of the history entry drawn. A draft outlives a way
 * forward, by a link or the browser's Forward, and goes with a `forget` or a
 * step Back out of the form, whichever button made it. Without a place to tell
 * Back from Forward by, any step through history is taken for Back.
 */
export function useFormMemory(): FormMemory {
  const { navigator } = useContext(NavigationContext);
  const { key } = useLocation();
  const entries = memories.get(navigator) ?? new Map<string, FormDraft>();
  memories.set(navigator, entries);

  const [held] = useState<FormDraft | null>(() => entries.get(key) ?? null);
  const forgotten = useRef(false);

  useEffect(() => {
    const from = place();
    forgotten.current = false;
    return () => {
      const history = navigator as typeof navigator & HistoryNow;
      // Strict mode's rehearsal of an unmount: nothing was left.
      if (history.location.key === key) {
        return;
      }
      const now = place();
      const wentOn =
        from === null || now === null ? history.action === 'PUSH' : now > from;
      if (!wentOn) {
        entries.delete(key);
      }
    };
  }, [navigator, entries, key]);

  const keep = useCallback(
    (draft: FormDraft) => {
      if (forgotten.current) {
        return;
      }
      // Taken out first, so the map's order is the order last touched.
      entries.delete(key);
      entries.set(key, draft);
      if (entries.size > DRAFTS_HELD) {
        const [oldest] = entries.keys();
        entries.delete(oldest);
      }
    },
    [entries, key]
  );

  const forget = useCallback(() => {
    forgotten.current = true;
    entries.delete(key);
  }, [entries, key]);

  return { held, keep, forget };
}
