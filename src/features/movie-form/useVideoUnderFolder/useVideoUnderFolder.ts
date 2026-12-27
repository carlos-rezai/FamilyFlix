import { useCallback, useRef, useState } from 'react';

import { folderBridge } from '@/api/folderBridge/folderBridge';
import { containingFolder } from '../api/api';

/** Where the last pick stands. */
interface PickAnswer {
  /**
   * The picked video's path, once the containing read answered that it lies
   * under a **Library folder**, else `null`.
   */
  pathUnderFolder: string | null;
  /** The pick lies under none, or has no path to read: it is not taken. */
  refused: boolean;
  /** The containing read has not answered yet. */
  checking: boolean;
}

export interface UseVideoUnderFolderResult extends PickAnswer {
  /**
   * A video was picked: read its path through the **Path bridge** and ask
   * whether it lies under a Library folder. A later pick's answer wins.
   */
  readVideo: (file: File) => void;
  /** The video slot was emptied: its answer goes, and a late one is dropped. */
  forgetVideo: () => void;
}

const NO_PICK: PickAnswer = {
  pathUnderFolder: null,
  refused: false,
  checking: false,
};

/**
 * Whether the video picked on a film's form can be taken: under a listed
 * **Library folder** it is, as its path; under none it is refused. A browser
 * has no path to read and draws no picker, so there it answers nothing.
 * `wasRefused` opens on a refusal the **Form memory** brought back.
 */
export function useVideoUnderFolder(
  wasRefused = false
): UseVideoUnderFolderResult {
  const [answer, setAnswer] = useState<PickAnswer>({
    ...NO_PICK,
    refused: wasRefused,
  });
  // Counts the picks, so an answer that lands after a later pick, or after the
  // slot was emptied, changes nothing.
  const videoPick = useRef(0);

  const readVideo = useCallback((file: File) => {
    const shell = folderBridge();
    if (shell === null) {
      return;
    }
    const pick = ++videoPick.current;
    const path = shell.pathOf(file);
    if (path === '') {
      setAnswer({ ...NO_PICK, refused: true });
      return;
    }
    setAnswer({ ...NO_PICK, checking: true });
    void containingFolder(path)
      .catch(() => null)
      .then((folderId) => {
        if (pick === videoPick.current) {
          setAnswer(
            folderId === null
              ? { ...NO_PICK, refused: true }
              : { ...NO_PICK, pathUnderFolder: path }
          );
        }
      });
  }, []);

  const forgetVideo = useCallback(() => {
    videoPick.current += 1;
    setAnswer(NO_PICK);
  }, []);

  return { ...answer, readVideo, forgetVideo };
}
