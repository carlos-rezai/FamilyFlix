import type { ReactNode } from 'react';

import { EmptyHome } from '../EmptyHome/EmptyHome';
import { useShelves } from '../useShelves/useShelves';

export interface EmptyShelvesProps {
  /** The payload that came back empty; `null` until the query's own lands. */
  landed: object | null;
  /** Read the body again, as a sync adds titles. */
  reload: () => void;
  /** The tab's own line, for a library that holds a title. */
  children: ReactNode;
}

/**
 * What a **Library tab**'s body draws when it lands empty with nothing
 * filtering it: nothing until the count of titles answers, then the **Empty
 * home** or the tab's own line.
 */
export function EmptyShelves({ landed, reload, children }: EmptyShelvesProps) {
  const shelves = useShelves(landed, reload);

  if (shelves === 'asking') return null;
  return shelves === 'none' ? <EmptyHome /> : children;
}
