import { useCallback, useRef, useState } from 'react';

import { folderBridge } from '@/api/folderBridge/folderBridge';
import { containingFolder } from '../api/api';

export interface UseVideoUnderFolderResult {
  /**
   * The picked video's path, once the containing read answered that it lies
   * under a **Library folder**, else `null`: a pick with one travels as its
   * path, a **Found file**, and is linked; one without as its bytes.
   */
  pathUnderFolder: string | null;
  /**
   * A video was picked: read its path through the **Path bridge** and ask
   * whether it lies under a Library folder. A later pick's answer wins.
   */
  readVideo: (file: File) => void;
  /** The video slot was emptied: its answer goes, and a late one is dropped. */
  forgetVideo: () => void;
}

/**
 * Whether the video picked on a film **Resolve** in the shell can be linked
 * where it lies: under a listed **Library folder** it can, under none it is
 * uploaded and copied. A browser has no path to read, so it answers `null`,
 * and so does every job but a Resolve.
 */
export function useVideoUnderFolder(
  /** The form is a **Resolve**, the one job whose pick may be linked. */
  resolve: boolean
): UseVideoUnderFolderResult {
  const [pathUnderFolder, setPathUnderFolder] = useState<string | null>(null);
  // Counts the picks, so an answer that lands after a later pick, or after the
  // slot was emptied, changes nothing.
  const videoPick = useRef(0);

  const readVideo = useCallback(
    (file: File) => {
      const shell = folderBridge();
      if (shell === null || !resolve) {
        return;
      }
      const pick = ++videoPick.current;
      setPathUnderFolder(null);
      const path = shell.pathOf(file);
      if (path === '') {
        return;
      }
      void containingFolder(path)
        .then((folderId) => {
          if (pick === videoPick.current && folderId !== null) {
            setPathUnderFolder(path);
          }
        })
        .catch(() => undefined);
    },
    [resolve]
  );

  const forgetVideo = useCallback(() => {
    videoPick.current += 1;
    setPathUnderFolder(null);
  }, []);

  return { pathUnderFolder, readVideo, forgetVideo };
}
