import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { folderBridge } from '@/api/folderBridge/folderBridge';
import { useSync } from '@/App/useSync/useSync';
import { useDelayedBusy } from '@/hooks/useDelayedBusy/useDelayedBusy';
import type { BusyPhase } from '@/types';
import { syncPath, syncState } from '@/utils';
import { fetchLibraryFolders } from '../api/api';

export interface ImportSetupState {
  /** The spreadsheet's path, as typed or picked. */
  sheet: string;
  /** Take a new path, which lets the last refusal go. */
  setSheet: (path: string) => void;
  /** Pick the file in the desktop app's dialog; `null` in a browser. */
  chooseFile: (() => Promise<void>) | null;
  /** Whether no folder is linked, `false` until the list is read. */
  noFolders: boolean;
  /** Start the import, and open its run once it has. Never rejects. */
  start: () => Promise<void>;
  /** The start's phase, on the **Loader timing**. */
  starting: BusyPhase;
  /** Why the last start was refused. */
  refusal: string | null;
}

/**
 * An **Import from spreadsheet** before it starts: the file, whether there is
 * a **Linked folder** to find its videos in, and the start, a refusal keeping
 * the path. One started after the screen was left opens nothing.
 */
export function useImportSetup(): ImportSetupState {
  const sync = useSync();
  const navigate = useNavigate();
  const [bridge] = useState(folderBridge);
  const [sheet, setPath] = useState('');
  const [refusal, setRefusal] = useState<string | null>(null);
  const [noFolders, setNoFolders] = useState(false);
  const { phase: starting, run } = useDelayedBusy();
  const here = useRef(false);

  useEffect(() => {
    let left = false;
    here.current = true;
    fetchLibraryFolders().then(
      (folders) => {
        if (!left) setNoFolders(folders.length === 0);
      },
      // Not known: the start says so itself when there is none.
      () => undefined
    );
    return () => {
      left = true;
      here.current = false;
    };
  }, []);

  const setSheet = (path: string): void => {
    setPath(path);
    setRefusal(null);
  };

  const start = async (): Promise<void> => {
    const sheetPath = sheet.trim();
    if (sheetPath === '') {
      setRefusal('Choose a spreadsheet first.');
      return;
    }
    setRefusal(null);
    try {
      await run(() => sync.start({ source: 'sheet', sheetPath }));
    } catch (error) {
      setRefusal(
        error instanceof Error ? error.message : 'Could not start the import.'
      );
      return;
    }
    if (here.current) {
      // In setup's place, so Back from the run steps past it to Settings.
      navigate(syncPath(), {
        replace: true,
        state: syncState({ fromSettings: true }),
      });
    }
  };

  const pickSheet = async (): Promise<void> => {
    const picked = (await bridge?.pickSheet()) ?? null;
    if (picked !== null) setSheet(picked);
  };

  return {
    sheet,
    setSheet,
    chooseFile: bridge === null ? null : pickSheet,
    noFolders,
    start,
    starting,
    refusal,
  };
}
