import { useEffect, useRef, useState } from 'react';

import { useSyncAdded } from '@/App/useSync/useSync';
import { fetchTitleCount } from '../api/api';

/**
 * What an empty body knows of the library around it: `asking` until the count
 * first answers, then `none` while no title is held, `some` otherwise.
 */
export type Shelves = 'asking' | 'none' | 'some';

/**
 * Tells the **Empty home** from an empty tab. `landed` is the payload a body
 * came back empty with, nothing filtering it, and `null` for any other: each
 * one asks for the count of titles, and `null` asks nothing. The last answer
 * stands while the next is out.
 *
 * As a sync adds titles the body is read again through `reload`, and what lands
 * asks again, so the shelves come back once there is something to put on them.
 * A count that can't be read is `some`, or the answer already given: the tab's
 * own line, never a blank home.
 */
export function useShelves(landed: object | null, reload: () => void): Shelves {
  const [shelves, setShelves] = useState<Shelves>('asking');

  useEffect(() => {
    if (landed === null) return undefined;

    let current = true;
    fetchTitleCount()
      .then((count) => {
        if (current) setShelves(count === 0 ? 'none' : 'some');
      })
      .catch(() => {
        if (current) setShelves((held) => (held === 'asking' ? 'some' : held));
      });
    return () => {
      current = false;
    };
  }, [landed]);

  const added = useSyncAdded();
  /** The titles added as of the last read. */
  const read = useRef(added);
  useEffect(() => {
    if (landed === null || read.current === added) return;
    read.current = added;
    reload();
  }, [landed, added, reload]);

  return shelves;
}
