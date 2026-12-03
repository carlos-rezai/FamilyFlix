import { useEffect, useState } from 'react';

import { useLibraryTab } from '@/hooks/useLibraryTab/useLibraryTab';
import type { GenreListPayload } from '@/types';
import { fetchNextGenres } from '../api/api';

/** What a **Then pill** holds before, or instead of, a list: nothing to offer. */
const NO_GENRES: GenreListPayload = { total: 0, genres: [] };

export interface UseNextGenresResult {
  /** The **Next genres** after the chain, with how many titles begin with it. */
  list: GenreListPayload;
  /** Whether the read for this chain has answered, well or not. */
  landed: boolean;
}

/**
 * The **Next genres** a **Then pill** is drawn from, read **once per tab and
 * chain**: never as the search settles or the sort changes, because the
 * offer describes the Genre rather than what the search left of it.
 *
 * A movie Genre is read; a blank one (the Other page) and the Series tab ask
 * nothing and never land, so no pill is drawn there. A failure lands on an
 * empty list rather than throwing: the pill then has nothing to offer and is
 * not drawn, and the rest of the header is untouched.
 */
export function useNextGenres(genre: string): UseNextGenresResult {
  const series = useLibraryTab() === 'series';
  const [read, setRead] = useState<{
    genre: string;
    list: GenreListPayload;
  } | null>(null);

  useEffect(() => {
    if (series || genre === '') {
      return undefined;
    }
    let current = true;

    fetchNextGenres(genre)
      .then((list) => {
        if (current) {
          setRead({ genre, list });
        }
      })
      .catch(() => {
        if (current) {
          setRead({ genre, list: NO_GENRES });
        }
      });

    return () => {
      current = false;
    };
  }, [genre, series]);

  const landed = !series && read !== null && read.genre === genre;
  return { list: landed && read ? read.list : NO_GENRES, landed };
}
