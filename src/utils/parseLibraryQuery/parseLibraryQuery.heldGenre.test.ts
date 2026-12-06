import { describe, it, expect } from 'vitest';

import { parseLibraryQuery } from './parseLibraryQuery';

/**
 * Genre pick, issue #759: since issue #758 nothing writes a home `?genre=`,
 * and the home no longer reads one. A `?genre=` held from a build that
 * filtered the home by genre is read past as any unknown parameter.
 */
const parse = (search: string) =>
  parseLibraryQuery(new URLSearchParams(search));

describe('parseLibraryQuery — a held ?genre=', () => {
  it.each(['Drama', 'Science%20Fiction', 'westerns', ''])(
    'reads past ?genre=%s',
    (value) => {
      expect(parse(`?genre=${value}`)).toEqual({ sort: 'recently-added' });
    }
  );

  it('keeps the search, the order and the rating beside it', () => {
    expect(parse('?q=comet&genre=Drama&sort=a-z&rating=8-10')).toEqual({
      sort: 'a-z',
      search: 'comet',
      ratingBand: { from: 8, below: 10 },
    });
  });
});
