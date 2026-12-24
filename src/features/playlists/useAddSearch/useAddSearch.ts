import { useState } from 'react';

import {
  FIRST_PAGE,
  PAGE,
} from '@/features/library-tree/libraryTreeView/libraryTreeView';
import type { TitleTab } from '@/types';

/** What the **Add titles dialog** adds from. */
export type AddTab = TitleTab | 'folders';

export interface AddSearch {
  tab: AddTab;
  query: string;
  /** How many titles are drawn at most. */
  limit: number;
  /** Turn to a tab, its search empty. */
  onTab: (tab: AddTab) => void;
  onQuery: (query: string) => void;
  showMore: () => void;
}

/**
 * Where the **Add titles dialog** is. Every tab and search opens at the
 * **Library tree**'s first page of titles, and _Show more_ adds its next.
 */
export function useAddSearch(): AddSearch {
  const [tab, setTab] = useState<AddTab>('movies');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(FIRST_PAGE);

  const onQuery = (next: string) => {
    setQuery(next);
    setLimit(FIRST_PAGE);
  };

  return {
    tab,
    query,
    limit,
    onTab: (next) => {
      setTab(next);
      onQuery('');
    },
    onQuery,
    showMore: () => setLimit((shown) => shown + PAGE),
  };
}
