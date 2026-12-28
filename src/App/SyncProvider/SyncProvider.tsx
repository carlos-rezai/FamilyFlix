import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  cancelSync,
  fetchCurrentSync,
  fetchLastSync,
  startSync,
} from '@/App/syncApi/syncApi';
import { useSnackbar } from '@/App/useSnackbar/useSnackbar';
import { SyncContext, type SyncState } from '@/App/useSync/useSync';
import type { CurrentSync, StartSync } from '@/types';
import { syncPath, syncState } from '@/utils';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';
import {
  attentionLabel,
  syncHeadline,
} from '@/utils/syncHeadline/syncHeadline';

/** How often the **Current sync** is read while it is live. */
const POLL_INTERVAL_MS = 500;

/** The hub the run's screen steps back onto when it was opened from there. */
const SETTINGS_PATH = '/settings';

/** The notice's sentence: what the run came to, and what is left to settle. */
const noticeOf = (run: CurrentSync): string =>
  run.added > 0 && run.raised > 0
    ? `${syncHeadline(run)}. ${attentionLabel(run.raised)}.`
    : `${syncHeadline(run)}.`;

export interface SyncProviderProps {
  children: ReactNode;
}

/**
 * Holds the **Current sync** and the **Last sync** above the routes, so a run
 * belongs to the app and not to its screen. Both are read once as the app
 * opens, which finds a run already going; the current one is then polled only
 * while it is live, a read that fails passed over for the next.
 *
 * A run heard to end while another screen is up raises one notice with _View_,
 * taken back once `/sync` is opened; one watched to its end, or already over
 * when the app opened, raises none.
 */
export function SyncProvider({ children }: SyncProviderProps) {
  const { notify, dismiss } = useSnackbar();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [current, setCurrent] = useState<CurrentSync | null>(null);
  const [last, setLast] = useState<CurrentSync | null>(null);
  const [loading, setLoading] = useState(true);
  /** Bumped by every start and cancel, so a read from before it is stale. */
  const generation = useRef(0);
  /** Counts `readAgain`'s reads, and the newest of them drawn. */
  const reads = useRef(0);
  const drawn = useRef(0);
  /** The screen up now, for a poll that lands between two renders. */
  const at = useRef(pathname);
  /** The run last announced, and its notice while that may still be up. */
  const announced = useRef<string | null>(null);
  const notice = useRef<number | null>(null);

  useLayoutEffect(() => {
    at.current = pathname;
    if (pathname === syncPath() && notice.current !== null) {
      dismiss(notice.current);
      notice.current = null;
    }
  }, [pathname, dismiss]);

  useEffect(() => {
    let left = false;
    const from = generation.current;
    void Promise.all([
      fetchCurrentSync().catch(() => null),
      fetchLastSync().catch(() => null),
    ]).then(([held, finished]) => {
      if (left) return;
      if (from === generation.current) setCurrent(held);
      setLast(finished);
      setLoading(false);
    });
    return () => {
      left = true;
    };
  }, []);

  /** A live run heard to have ended: the last one now, and announced once. */
  const finish = useCallback(
    (run: CurrentSync) => {
      setLast(run);
      // On the run's own screen its end is seen, and needs no notice.
      if (at.current === syncPath() || announced.current === run.id) return;
      announced.current = run.id;
      notice.current = notify({
        variant: run.raised > 0 ? 'info' : 'success',
        message: noticeOf(run),
        action: {
          label: 'View',
          onClick: () =>
            navigate(syncPath(), {
              state: syncState({ fromSettings: at.current === SETTINGS_PATH }),
            }),
        },
      });
    },
    [navigate, notify]
  );
  // `navigate` is a new one on every screen: read by the poll, never its cause.
  const onFinish = useRef(finish);
  useLayoutEffect(() => {
    onFinish.current = finish;
  }, [finish]);

  const live = isLiveSync(current);
  useEffect(() => {
    if (!live) return undefined;

    let stopped = false;
    const timer = setInterval(async () => {
      const from = generation.current;
      try {
        const next = await fetchCurrentSync();
        if (stopped || from !== generation.current) return;
        setCurrent(next);
        if (next?.phase === 'finished') {
          stopped = true;
          generation.current += 1;
          onFinish.current(next);
        }
      } catch {
        // One missed poll is nothing: the next is half a second away.
      }
    }, POLL_INTERVAL_MS);

    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [live]);

  const start = useCallback(async (from: StartSync) => {
    let run: CurrentSync | null;
    try {
      run = await startSync(from);
    } catch (refused) {
      // A run going on is not the import that was asked for.
      if (from.source === 'sheet') throw refused;
      // Another window, or a press before the first read, may have it going.
      run = await fetchCurrentSync().catch(() => null);
      if (!isLiveSync(run)) throw refused;
    }
    generation.current += 1;
    setCurrent(run);
  }, []);

  const cancel = useCallback(async () => {
    await cancelSync();
    generation.current += 1;
    const from = generation.current;
    let run: CurrentSync | null;
    try {
      run = await fetchCurrentSync();
    } catch {
      // The run is still polled, and the next read finds it stopped.
      return;
    }
    if (from !== generation.current) return;
    setCurrent(run);
    if (run?.phase === 'finished') {
      generation.current += 1;
      onFinish.current(run);
    }
  }, []);

  const readAgain = useCallback(async () => {
    const from = generation.current;
    reads.current += 1;
    const read = reads.current;
    try {
      const [held, finished] = await Promise.all([
        fetchCurrentSync(),
        fetchLastSync(),
      ]);
      return () => {
        if (from !== generation.current || read < drawn.current) return;
        drawn.current = read;
        setCurrent(held);
        setLast(finished);
      };
    } catch {
      return () => undefined;
    }
  }, []);

  const value = useMemo<SyncState>(
    () => ({ current, last, loading, start, cancel, readAgain }),
    [current, last, loading, start, cancel, readAgain]
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}
