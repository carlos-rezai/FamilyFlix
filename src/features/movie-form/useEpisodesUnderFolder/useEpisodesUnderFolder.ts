import { useCallback, useRef, useState } from 'react';

import { folderBridge } from '@/api/folderBridge/folderBridge';
import { containingFolder } from '../api/api';

export interface UseEpisodesUnderFolderResult {
  /**
   * Episode files were picked: read each one's path through the **Path
   * bridge** and ask whether it lies under a **Library folder**. Those that do
   * are handed to `onTaken`, in the order picked, once all have answered.
   */
  readEpisodes: (files: readonly File[]) => void;
  /** The last pick held a video under no Library folder. */
  refused: boolean;
  /** A pick has not been answered yet. */
  checking: boolean;
  /** An episode was removed: the refusal goes. */
  forgetRefusal: () => void;
}

/** A picked file's path, when it lies under a listed folder, else `null`. */
async function pathUnderFolder(path: string): Promise<string | null> {
  if (path === '') {
    return null;
  }
  const folderId = await containingFolder(path).catch(() => null);
  return folderId === null ? null : path;
}

/**
 * `useVideoUnderFolder` for a show's episode files, a list rather than a slot:
 * every pick's videos under a Library folder are taken, whenever they answer,
 * and the last pick says whether one was refused. `wasRefused` opens on a
 * refusal the **Form memory** brought back.
 */
export function useEpisodesUnderFolder(
  onTaken: (paths: readonly string[]) => void,
  wasRefused = false
): UseEpisodesUnderFolderResult {
  const [refused, setRefused] = useState(wasRefused);
  const [pending, setPending] = useState(0);
  const lastPick = useRef(0);

  const readEpisodes = useCallback(
    (files: readonly File[]) => {
      const shell = folderBridge();
      if (shell === null) {
        return;
      }
      const pick = ++lastPick.current;
      setRefused(false);
      setPending((picks) => picks + 1);
      void Promise.all(
        files.map((file) => pathUnderFolder(shell.pathOf(file)))
      ).then((answers) => {
        const taken = answers.filter((path) => path !== null);
        setPending((picks) => picks - 1);
        if (taken.length > 0) {
          onTaken(taken);
        }
        if (pick === lastPick.current) {
          setRefused(taken.length < answers.length);
        }
      });
    },
    [onTaken]
  );

  const forgetRefusal = useCallback(() => setRefused(false), []);

  return { readEpisodes, refused, checking: pending > 0, forgetRefusal };
}
