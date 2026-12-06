import { describe, it, expect } from 'vitest';

import { parseLibraryQuery } from './parseLibraryQuery';

/** The URL as the router hands it over, written the way a browser shows it. */
function params(search: string): URLSearchParams {
  return new URLSearchParams(search);
}

describe('parseLibraryQuery — an unfiltered home', () => {
  it('reads a clean “/” as the default library query', () => {
    // No query string is the state the home starts in, and it must parse
    // rather than need a special case above it.
    expect(parseLibraryQuery(params(''))).toEqual({ sort: 'recently-added' });
  });

  it('carries the sort the home rows already use, so nothing has to default it later', () => {
    expect(parseLibraryQuery(params('')).sort).toBe('recently-added');
  });
});

describe('parseLibraryQuery — the search text', () => {
  it('reads “q” as the query’s search text', () => {
    expect(parseLibraryQuery(params('?q=lighthouse'))).toEqual({
      sort: 'recently-added',
      search: 'lighthouse',
    });
  });

  it('holds no search text when “q” is absent', () => {
    expect(parseLibraryQuery(params('?scroll=120')).search).toBeUndefined();
  });

  it('treats an empty “q” as no search at all, so a cleared box is the plain home', () => {
    // A stale URL can carry `?q=`; it means the same as not searching.
    expect(parseLibraryQuery(params('?q=')).search).toBeUndefined();
  });

  it('keeps a term that a URL had to encode', () => {
    expect(parseLibraryQuery(params('?q=comet%20season')).search).toBe(
      'comet season'
    );
  });

  it('keeps the case the parent typed, and leaves matching to the server', () => {
    expect(parseLibraryQuery(params('?q=MATRIX')).search).toBe('MATRIX');
  });
});

describe('parseLibraryQuery — a hostile or stale URL', () => {
  it('ignores parameters that are none of its business', () => {
    // A bookmark from an older build, or a link with tracking on it, still
    // opens rather than crashing.
    expect(
      parseLibraryQuery(params('?utm_source=email&scroll=120&q=lighthouse'))
    ).toEqual({ sort: 'recently-added', search: 'lighthouse' });
  });

  it('opens an unrecognised URL as the plain home rather than failing', () => {
    expect(parseLibraryQuery(params('?nonsense&=&foo=bar'))).toEqual({
      sort: 'recently-added',
    });
  });
});

describe('parseLibraryQuery — the sort order', () => {
  it('reads every sort the dropdown can write', () => {
    // The five slugs are the ones already on the wire; the URL carries them
    // unchanged rather than inventing a second spelling for each.
    expect(parseLibraryQuery(params('?sort=a-z')).sort).toBe('a-z');
    expect(parseLibraryQuery(params('?sort=year')).sort).toBe('year');
    expect(parseLibraryQuery(params('?sort=highest-rated')).sort).toBe(
      'highest-rated'
    );
    expect(parseLibraryQuery(params('?sort=unwatched-first')).sort).toBe(
      'unwatched-first'
    );
    expect(parseLibraryQuery(params('?sort=recently-added')).sort).toBe(
      'recently-added'
    );
  });

  it('falls back to the default order when “sort” is absent', () => {
    expect(parseLibraryQuery(params('?q=lighthouse')).sort).toBe(
      'recently-added'
    );
  });

  it('falls back to the default order for an empty “sort”', () => {
    expect(parseLibraryQuery(params('?sort=')).sort).toBe('recently-added');
  });

  it('falls back to the default order for a sort it does not recognise', () => {
    // A hand-edited URL opens the plain home rather than asking the server
    // something it will refuse.
    expect(parseLibraryQuery(params('?sort=by-vibes')).sort).toBe(
      'recently-added'
    );
  });

  it('is not fooled by a sort that only looks like one', () => {
    expect(parseLibraryQuery(params('?sort=A-Z')).sort).toBe('recently-added');
    expect(parseLibraryQuery(params('?sort=a-z ')).sort).toBe('recently-added');
  });

  it('reads the sort and the search together, as one query', () => {
    expect(parseLibraryQuery(params('?q=comet&sort=a-z'))).toEqual({
      sort: 'a-z',
      search: 'comet',
    });
  });
});

// --- 05 — Search + filter, Phase 5: "the Rating dropdown" (issue #37) ---------

describe('parseLibraryQuery: the Rating band, around the rest', () => {
  it('holds no band when “rating” is absent', () => {
    expect(
      parseLibraryQuery(params('?q=lighthouse')).ratingBand
    ).toBeUndefined();
  });

  it('drops a negative rating, or one above the top of the scale', () => {
    expect(parseLibraryQuery(params('?rating=-2')).ratingBand).toBeUndefined();
    expect(parseLibraryQuery(params('?rating=11')).ratingBand).toBeUndefined();
  });

  it('opens the plain home rather than failing on a bad rating', () => {
    expect(parseLibraryQuery(params('?rating=%F0%9F%92%A5'))).toEqual({
      sort: 'recently-added',
    });
  });

  it('leaves the rest of the query alone when the rating is dropped', () => {
    expect(
      parseLibraryQuery(params('?q=comet&rating=nonsense&sort=a-z'))
    ).toEqual({
      sort: 'a-z',
      search: 'comet',
    });
  });

  it('takes the term, the order and the band as one query', () => {
    // "Highest rated films with a lighthouse in them" is one question.
    expect(
      parseLibraryQuery(params('?q=lighthouse&sort=a-z&rating=8-10'))
    ).toEqual({
      sort: 'a-z',
      search: 'lighthouse',
      ratingBand: { from: 8, below: 10 },
    });
  });
});
