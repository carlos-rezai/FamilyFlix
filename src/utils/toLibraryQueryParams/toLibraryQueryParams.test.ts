import { describe, it, expect } from 'vitest';

import { toLibraryQueryParams } from './toLibraryQueryParams';
import { DEFAULT_MOVIE_SORT, MOVIE_SORTS, type LibraryQuery } from '@/types';
import { parseLibraryQuery, WHOLE_STAR_BANDS } from '@/utils';

/** What the parameters look like once they reach a URL. */
const written = (query: LibraryQuery) => toLibraryQueryParams(query).toString();

describe('toLibraryQueryParams — the unfiltered library', () => {
  it('writes nothing at all when every part is at its default', () => {
    // A clean “/” is the request the parent is looking at, not a longhand of it.
    expect(written({ sort: DEFAULT_MOVIE_SORT })).toBe('');
  });

  it('omits an empty search, the way a cleared box leaves no “q” behind', () => {
    expect(written({ sort: DEFAULT_MOVIE_SORT, search: '' })).toBe('');
  });
});

describe('toLibraryQueryParams — one part at a time', () => {
  it('writes the search under the wire name the route reads', () => {
    expect(written({ sort: DEFAULT_MOVIE_SORT, search: 'comet' })).toBe(
      'q=comet'
    );
  });

  it('writes every order but the default one', () => {
    for (const sort of MOVIE_SORTS) {
      expect(written({ sort })).toBe(
        sort === DEFAULT_MOVIE_SORT ? '' : `sort=${sort}`
      );
    }
  });

  it('encodes a search with a space in it', () => {
    expect(written({ sort: DEFAULT_MOVIE_SORT, search: 'red comet' })).toBe(
      'q=red+comet'
    );
  });
});

describe('toLibraryQueryParams — a fully narrowed library', () => {
  it('writes all three parts in the order the wire names them', () => {
    expect(
      written({
        sort: 'a-z',
        search: 'comet',
        ratingBand: { from: 8, below: 10 },
      })
    ).toBe('q=comet&sort=a-z&rating=8-10');
  });
});

/**
 * Every settled query a control can arrive at, named for what it is. Settled is
 * the point: these are queries as `parseLibraryQuery` produces them, with an
 * absent filter absent rather than empty — an empty `search` is not a query the
 * parser can hand back, so it is not one the round-trip owes anything to.
 */
const SETTLED_QUERIES: ReadonlyArray<readonly [string, LibraryQuery]> = [
  ['the unfiltered library', { sort: DEFAULT_MOVIE_SORT }],
  ['a search alone', { sort: DEFAULT_MOVIE_SORT, search: 'comet' }],
  [
    'a search with a space in it',
    { sort: DEFAULT_MOVIE_SORT, search: 'red comet' },
  ],
  ...MOVIE_SORTS.map((sort) => [`the ${sort} order alone`, { sort }] as const),
  ...WHOLE_STAR_BANDS.map(
    (ratingBand) =>
      [
        `the band from ${ratingBand.from} alone`,
        { sort: DEFAULT_MOVIE_SORT, ratingBand: { ...ratingBand } },
      ] as const
  ),
  [
    'all three parts at once',
    {
      sort: 'unwatched-first',
      search: 'comet',
      ratingBand: { from: 6, below: 8 },
    },
  ],
];

describe('toLibraryQueryParams — the round trip', () => {
  // The serializer and the parser are one unit of correctness in two folders.
  // A query written to the URL and read back must be the same query, or the
  // request narrows on something the pill does not show. Until this test the
  // property rested on two independently-written functions happening to agree.
  it.each(SETTLED_QUERIES)(
    'survives a write and a read: %s',
    (_name, query) => {
      expect(parseLibraryQuery(toLibraryQueryParams(query))).toEqual(query);
    }
  );
});
