import { describe, expect, it } from 'vitest';

import { DEFAULT_MOVIE_SORT } from '@/types';
import { parseLibraryQuery } from './parseLibraryQuery';

// Rating bands (issue #779): `?rating=` reads as the query's **Rating band**,
// through `parseRatingBand`, under its domain name `ratingBand`.

const params = (search: string) => new URLSearchParams(search);

describe('parseLibraryQuery: the Rating band', () => {
  it('reads a whole-star chip as the query’s band', () => {
    expect(parseLibraryQuery(params('?rating=6-8'))).toEqual({
      sort: DEFAULT_MOVIE_SORT,
      ratingBand: { from: 6, below: 8 },
    });
  });

  it('reads 10 as the top band', () => {
    expect(parseLibraryQuery(params('?rating=10')).ratingBand).toEqual({
      from: 10,
    });
  });

  it('reads a half-star chip, though the pill does not list it yet', () => {
    expect(parseLibraryQuery(params('?rating=5-6')).ratingBand).toEqual({
      from: 5,
      below: 6,
    });
  });

  it('holds nothing for a log-82 floor such as 7.5, a bare 0, an empty value or junk', () => {
    for (const value of ['7.5', '0', '', 'four', '6-4']) {
      expect(parseLibraryQuery(params(`?rating=${value}`))).toEqual({
        sort: DEFAULT_MOVIE_SORT,
      });
    }
  });
});
