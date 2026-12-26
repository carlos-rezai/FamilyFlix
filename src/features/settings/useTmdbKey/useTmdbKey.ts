import { useCallback, useEffect, useRef, useState } from 'react';

import type { BusyPhase } from '@/types';
import { useSnackbar } from '@/App/useSnackbar/useSnackbar';
import { useDelayedBusy } from '@/hooks/useDelayedBusy/useDelayedBusy';
import { fetchTmdbKey } from '@/api/fetchTmdbKey/fetchTmdbKey';
import { announceTmdbKeySaved } from '@/api/tmdbKeySaved/tmdbKeySaved';
import { saveTmdbKey } from '../api/api';

export interface TmdbKeyState {
  /** What is in the field — the stored key once it lands, then what is typed. */
  key: string;
  /** Whether the stored key is what the field holds. */
  connected: boolean;
  /**
   * The test's **Busy phase**, on the **Loader timing**. Its result, the
   * notice and the stored key, lands only once the loader's hold is out.
   */
  testing: BusyPhase;
  /** The field's edit. */
  onKey(key: string): void;
  /** _Test connection_: the test and the save in one, raising its notice. */
  test(): Promise<void>;
}

/**
 * The Network group's key: the stored one read on mount, and _Test
 * connection_ — `POST /api/tmdb/key` — raising one of the four notices through
 * `useSnackbar()`. **Connected** is a comparison, not a flag: the stored key
 * is in the field, so the moment the field is edited it no longer is.
 */
export function useTmdbKey(): TmdbKeyState {
  const { notify } = useSnackbar();
  const [stored, setStored] = useState<string | null>(null);
  const [key, setKey] = useState('');
  const { phase: testing, run } = useDelayedBusy();
  // A key typed before the read lands is not overwritten by it.
  const edited = useRef(false);
  // Nor is a key saved before it lands taken for not stored.
  const saved = useRef(false);

  useEffect(() => {
    let wanted = true;

    fetchTmdbKey().then(
      (landed) => {
        if (!wanted || saved.current) {
          return;
        }
        setStored(landed);
        if (landed !== null && !edited.current) {
          setKey(landed);
        }
      },
      () => undefined
    );

    return () => {
      wanted = false;
    };
  }, []);

  const onKey = useCallback((next: string) => {
    edited.current = true;
    setKey(next);
  }, []);

  const test = useCallback(async (): Promise<void> => {
    if (key.trim().length === 0) {
      notify({ variant: 'warning', message: 'Paste a key first.' });
      return;
    }

    const outcome = await run(() => saveTmdbKey(key));

    if (outcome.kind === 'saved') {
      saved.current = true;
      setStored(outcome.key);
      setKey(outcome.key);
      announceTmdbKeySaved();
      notify({ variant: 'success', message: 'Connected to TMDB.' });
    } else if (outcome.kind === 'refused') {
      notify({ variant: 'error', message: "TMDB didn't accept that key." });
    } else {
      notify({ variant: 'error', message: "Couldn't reach TMDB." });
    }
  }, [run, key, notify]);

  return {
    key,
    connected: stored !== null && stored === key,
    testing,
    onKey,
    test,
  };
}
