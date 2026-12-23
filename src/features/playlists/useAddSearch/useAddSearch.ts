import { useState } from 'react';

import type { TitleTab } from '@/types';

/** The **Library tree**'s numbers: the first 25 titles, then 50 more a press. */
const FIRST_PAGE = 25;
export const PAGE = 50;

export interface AddSearch {
  tab: TitleTab;
  query: string;
  /** How many titles are drawn at most. */
  limit: number;
  /** Turn to a tab, its search empty. */
  onTab: (tab: TitleTab) => void;
  onQuery: (query: string) => void;
  showMore: () => void;
}

/** Where the **Add titles dialog** is: every tab and search opens at 25 rows. */
export function useAddSearch(): AddSearch {
  const [tab, setTab] = useState<TitleTab>('movies');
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
