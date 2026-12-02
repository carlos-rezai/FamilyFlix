import { stat } from 'node:fs/promises';

import type { FileStamp } from '../../library';

/**
 * A file's **File stamp**, its size and `mtimeMs` from one `stat`; `null`
 * for a file that is not there or can't be read. What `Media.storedStamp`
 * and the **Layout fill** both read.
 */
export async function fileStamp(path: string): Promise<FileStamp | null> {
  try {
    const { size, mtimeMs } = await stat(path);
    return { size, mtimeMs };
  } catch {
    return null;
  }
}

/** Whether two File stamps agree: the same size and the same `mtimeMs`. */
export const sameStamp = (a: FileStamp, b: FileStamp): boolean =>
  a.size === b.size && a.mtimeMs === b.mtimeMs;
