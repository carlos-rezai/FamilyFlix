import { useEffect, useState } from 'react';

import { useLibraryTab } from '@/hooks/useLibraryTab/useLibraryTab';
import type { GenreListPayload } from '@/types';
import { fetchNextGenres, fetchNextSeriesGenres } from '../api/api';

/** What a **Then pill** holds before, or instead of, a list: nothing to
 *  offer. */
const NO_GENRES: GenreListPayload = { total: 0, genres: [] };

export interface UseNextGenresResult {
  /** The **Next genres** after the chain, with how many titles begin with
   *  it. */
  list: GenreListPayload;
  /** Whether the read for this chain has answered, well or not. */
  landed: boolean;
  /** Whether that answer was a failure rather than a list. */
  failed: boolean;
}

/**
 * The **Next genres** a **Then pill** is drawn from, read **once per tab and
 * chain**: never as the search settles or the sort changes, because the
 * offer describes the Genre rather than what the search left of it.
 *
 * The chain is the Genre for the first pill's read, and the Genre and the
 * **Second genre** for the second's. Each tab reads its own: films, or
 * series under the Series tab, read again when the tab switches. A `null`
 * chain asks nothing and never lands, so no pill is drawn for it. A failure
 * lands on an empty list, marked `failed`, rather than throwing: the pill
 * then has nothing to offer and is not drawn unless its pick is in the URL,
 * and the rest of the header is untouched.
 */
export function useNextGenres(
  chain: readonly string[] | null
): UseNextGenresResult {
  const series = useLibraryTab() === 'series';
  // A caller spells its chain afresh each render, so the read is keyed by
  // what the chain says rather than by which array holds it.
  const key = chain === null ? null : JSON.stringify(chain);
  const [read, setRead] = useState<{
    key: string;
    series: boolean;
    list: GenreListPayload;
    failed: boolean;
  } | null>(null);

  useEffect(() => {
    if (key === null) {
      return undefined;
    }
    let current = true;

    (series ? fetchNextSeriesGenres : fetchNextGenres)(
      JSON.parse(key) as string[]
    )
      .then((list) => {
        if (current) {
          setRead({ key, series, list, failed: false });
        }
      })
      .catch(() => {
        if (current) {
          setRead({ key, series, list: NO_GENRES, failed: true });
        }
      });

    return () => {
      current = false;
    };
  }, [key, series]);

  const landed = read !== null && read.key === key && read.series === series;
  return {
    list: landed && read ? read.list : NO_GENRES,
    landed,
    failed: landed && read !== null && read.failed,
  };
}
