import { useEffect, useState } from 'react';

import { useLibraryTab } from '@/hooks/useLibraryTab/useLibraryTab';
import type { GenreListPayload } from '@/types';
import { fetchNextGenres, fetchNextSeriesGenres } from '../api/api';

/** What a **Then pill** holds before, or instead of, a list: nothing to offer. */
const NO_GENRES: GenreListPayload = { total: 0, genres: [] };

export interface UseNextGenresResult {
  /** The **Next genres** after the chain, with how many titles begin with it. */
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
 * The chain is the Genre, then the **Second genre** for the second pill's
 * read. Each tab reads its own: films, or series under the Series tab, read
 * again when the tab switches. A blank link in the chain (the Other page, or
 * no second picked) asks nothing and never lands, so no pill is drawn there. A failure lands on an
 * empty list, marked `failed`, rather than throwing: the pill then has nothing
 * to offer and is not drawn unless its pick is in the URL, and the rest of the
 * header is untouched.
 */
export function useNextGenres(
  genre: string,
  second?: string
): UseNextGenresResult {
  const series = useLibraryTab() === 'series';
  const [read, setRead] = useState<{
    genre: string;
    second: string | undefined;
    series: boolean;
    list: GenreListPayload;
    failed: boolean;
  } | null>(null);

  useEffect(() => {
    if (genre === '' || second === '') {
      return undefined;
    }
    let current = true;

    (series ? fetchNextSeriesGenres : fetchNextGenres)(
      second === undefined ? [genre] : [genre, second]
    )
      .then((list) => {
        if (current) {
          setRead({ genre, second, series, list, failed: false });
        }
      })
      .catch(() => {
        if (current) {
          setRead({ genre, second, series, list: NO_GENRES, failed: true });
        }
      });

    return () => {
      current = false;
    };
  }, [genre, second, series]);

  const landed =
    read !== null &&
    read.genre === genre &&
    read.second === second &&
    read.series === series;
  return {
    list: landed && read ? read.list : NO_GENRES,
    landed,
    failed: landed && read !== null && read.failed,
  };
}
