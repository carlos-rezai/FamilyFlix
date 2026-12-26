import { useCallback, useEffect, useRef, useState } from 'react';

import { addLibraryFolder } from '@/api/addLibraryFolder/addLibraryFolder';
import { bringBackLeftOut } from '@/api/bringBackLeftOut/bringBackLeftOut';
import { fetchLibraryFolders } from '@/api/fetchLibraryFolders/fetchLibraryFolders';
import { removeLibraryFolder } from '@/api/removeLibraryFolder/removeLibraryFolder';
import { useSync } from '@/App/useSync/useSync';
import { useDelayedBusy } from '@/hooks/useDelayedBusy/useDelayedBusy';
import { useDelayedBusyByKey } from '@/hooks/useDelayedBusyByKey/useDelayedBusyByKey';
import type { BusyPhase, LibraryFolderView } from '@/types';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';

/** A refused _Remove_ or _Bring back_, by the folder it was about. */
interface RowRefusal {
  id: string;
  sentence: string;
}

/** What a press on a row came to, whichever it was. */
type RowOutcome = { kind: string } | { kind: 'refused'; sentence: string };

export interface LinkedFoldersState {
  /** The listed folders, `null` until the first read lands. */
  folders: LibraryFolderView[] | null;
  /** Whether a sync is reading this folder, its row not yet read again. */
  checking: (id: string) => boolean;
  /**
   * Link every path, in order, then start one sync if any was taken. Resolves
   * whether all were; never rejects.
   */
  add: (paths: readonly string[]) => Promise<boolean>;
  /** The add's phase, on the **Loader timing**. */
  adding: BusyPhase;
  /** Why the last add was refused, until the next, or `clearRefusal`. */
  refusal: string | null;
  clearRefusal: () => void;
  /** Take a folder off the list. Never rejects. */
  remove: (id: string) => Promise<void>;
  /** Forget a folder's **Left-out videos**. Never rejects. */
  bringBack: (id: string) => Promise<void>;
  /** A row's press, on the **Loader timing**. */
  rowPhase: (id: string) => BusyPhase;
  rowRefusal: RowRefusal | null;
}

/**
 * The **Linked folders**, always as the server has them: read as the screen
 * opens, as the window regains focus, as a sync moves from one folder to the
 * next and ends, and after every change made here.
 */
export function useLinkedFolders(): LinkedFoldersState {
  const { current, start } = useSync();
  const live = isLiveSync(current);
  const readingId = live ? (current?.folderId ?? null) : null;

  const [folders, setFolders] = useState<LibraryFolderView[] | null>(null);
  /** The folder being read as the list drawn was asked for. */
  const [readDuring, setReadDuring] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [rowRefusal, setRowRefusal] = useState<RowRefusal | null>(null);
  const { phase: adding, run: runAdd } = useDelayedBusy();
  const { phaseOf: rowPhase, run: runRow } = useDelayedBusyByKey();

  const reading = useRef(readingId);
  /** Counts the reads, so one that a newer has overtaken draws nothing. */
  const reads = useRef(0);

  /** Ask for the list, and resolve what draws it, for the caller to time. */
  const ask = useCallback(async () => {
    reads.current += 1;
    const mine = reads.current;
    const during = reading.current;
    const listed = await fetchLibraryFolders().catch(() => null);
    return () => {
      if (mine !== reads.current) return;
      // A read that fails keeps the list, but holds no row at _Checking…_.
      if (listed !== null) setFolders(listed);
      setReadDuring(during);
    };
  }, []);

  const read = useCallback(async () => {
    const draw = await ask();
    draw();
  }, [ask]);

  useEffect(() => {
    reading.current = readingId;
    void read();
  }, [read, readingId, live]);

  useEffect(() => {
    const onFocus = () => void read();
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      reads.current += 1;
    };
  }, [read]);

  /**
   * Link the paths: why the last refused was, and what draws the list if any
   * was taken, else `null`.
   */
  const link = async (paths: readonly string[]) => {
    let taken = false;
    let refused: string | null = null;
    for (const path of paths) {
      try {
        const outcome = await addLibraryFolder(path);
        if (outcome.kind === 'refused') refused = outcome.sentence;
        else taken = true;
      } catch {
        refused = 'Could not add the folder. Try again.';
      }
    }
    return { draw: taken ? await ask() : null, refused };
  };

  const add = async (paths: readonly string[]): Promise<boolean> => {
    const { draw, refused } = await runAdd(() => link(paths));
    setRefusal(refused);
    if (draw !== null) {
      draw();
      try {
        await start({ source: 'folders' });
      } catch (error) {
        // The folder is linked all the same; only its sync did not start.
        setRefusal(
          error instanceof Error ? error.message : 'Could not start the sync.'
        );
      }
    }
    return refused === null;
  };

  const press = async (
    id: string,
    send: (id: string) => Promise<RowOutcome>,
    failed: string
  ): Promise<void> => {
    const { draw, sentence } = await runRow(id, async () => {
      try {
        const outcome = await send(id);
        if ('sentence' in outcome) {
          return { draw: null, sentence: outcome.sentence };
        }
      } catch {
        return { draw: null, sentence: failed };
      }
      return { draw: await ask(), sentence: null };
    });
    draw?.();
    setRowRefusal(sentence === null ? null : { id, sentence });
  };

  return {
    folders,
    checking: (id) => id === readingId || id === readDuring,
    add,
    adding,
    refusal,
    clearRefusal: () => setRefusal(null),
    remove: (id) =>
      press(id, removeLibraryFolder, 'Could not remove the folder. Try again.'),
    bringBack: (id) =>
      press(id, bringBackLeftOut, 'Could not bring them back. Try again.'),
    rowPhase,
    rowRefusal,
  };
}
