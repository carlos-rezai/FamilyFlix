import { beforeEach } from 'vitest';

import { fakeFolderBridge } from '../fakeFolderBridge/fakeFolderBridge';
import { okResponse } from '../fakeResponse/fakeResponse';

type Fetch = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

/** Where a file picked under `linkedPicks` lies. */
export const linkedPathOf = (name: string): string =>
  `E:\\Library\\Picked\\${name}`;

/**
 * The shell, every file picked in it lying inside a linked folder: the
 * **Path bridge** reads each as `linkedPathOf` its name, and `answering` a
 * suite's own `fetch` answers the containing read ahead of it, unrecorded.
 * For a form suite about something other than where a video lies. Call it at
 * the top of a file or a `describe`.
 */
export function linkedPicks() {
  const bridge = fakeFolderBridge();
  beforeEach(() => {
    bridge.folders.pathOf = (file: File) => linkedPathOf(file.name);
  });
  return {
    answering:
      (fetch: Fetch): Fetch =>
      (input, init) =>
        String(input).includes('/api/library-folders/containing')
          ? Promise.resolve(okResponse({ libraryFolderId: 'library' }))
          : fetch(input, init),
  };
}
