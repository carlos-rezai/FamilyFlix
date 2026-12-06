import { describe, expect, it } from 'vitest';

import { DEFAULT_MOVIE_SORT, type LibraryQuery } from '@/types';
import { parseLibraryQuery } from '@/utils';
import { toLibraryQueryParams } from './toLibraryQueryParams';

// Rating bands (issue #779): a **Rating band** is written `from-below`, the
// top band `from` alone, under the wire name `rating`.

const written = (query: LibraryQuery) => toLibraryQueryParams(query).toString();

describe('toLibraryQueryParams: the Rating band', () => {
  it('writes a band as from-below', () => {
    expect(
      written({ sort: DEFAULT_MOVIE_SORT, ratingBand: { from: 6, below: 8 } })
    ).toBe('rating=6-8');
  });

  it('writes the top band as its floor alone', () => {
    expect(
      written({ sort: DEFAULT_MOVIE_SORT, ratingBand: { from: 10 } })
    ).toBe('rating=10');
  });
});

describe('toLibraryQueryParams: the Rating band round trip', () => {
  const queries: [string, LibraryQuery][] = [
    ['a band', { sort: DEFAULT_MOVIE_SORT, ratingBand: { from: 0, below: 2 } }],
    ['the top band', { sort: DEFAULT_MOVIE_SORT, ratingBand: { from: 10 } }],
    [
      'a band with a search and a sort',
      {
        sort: 'a-z',
        search: 'lighthouse',
        ratingBand: { from: 8, below: 10 },
      },
    ],
  ];

  it.each(queries)('survives a write and a read: %s', (_name, query) => {
    expect(parseLibraryQuery(toLibraryQueryParams(query))).toEqual(query);
  });
});
