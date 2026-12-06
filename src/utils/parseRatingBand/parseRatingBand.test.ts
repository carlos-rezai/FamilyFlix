import { describe, expect, it } from 'vitest';

import {
  HALF_STAR_BANDS,
  parseRatingBand,
  ratingBandParam,
  WHOLE_STAR_BANDS,
} from './parseRatingBand';

// Rating bands (issue #779): a `?rating=` value reads as a **Rating band**
// only when it is one of either mode's chips; anything else is All ratings.

describe('the chip lists', () => {
  it('knows the whole-star chips, 5 then 4+ down to 0+, strongest first', () => {
    expect(WHOLE_STAR_BANDS).toEqual([
      { from: 10 },
      { from: 8, below: 10 },
      { from: 6, below: 8 },
      { from: 4, below: 6 },
      { from: 2, below: 4 },
      { from: 0, below: 2 },
    ]);
  });

  it('knows the half-star chips, 5 then 4.5 down to 0, strongest first', () => {
    expect(HALF_STAR_BANDS).toEqual([
      { from: 10 },
      { from: 9, below: 10 },
      { from: 8, below: 9 },
      { from: 7, below: 8 },
      { from: 6, below: 7 },
      { from: 5, below: 6 },
      { from: 4, below: 5 },
      { from: 3, below: 4 },
      { from: 2, below: 3 },
      { from: 1, below: 2 },
      { from: 0, below: 1 },
    ]);
  });
});

describe('parseRatingBand: a chip', () => {
  it('reads each whole-star chip as the URL carries it', () => {
    expect(parseRatingBand('8-10')).toEqual({ from: 8, below: 10 });
    expect(parseRatingBand('6-8')).toEqual({ from: 6, below: 8 });
    expect(parseRatingBand('4-6')).toEqual({ from: 4, below: 6 });
    expect(parseRatingBand('2-4')).toEqual({ from: 2, below: 4 });
    expect(parseRatingBand('0-2')).toEqual({ from: 0, below: 2 });
  });

  it('reads each half-star chip as the URL carries it', () => {
    for (let from = 0; from < 10; from += 1) {
      expect(parseRatingBand(`${from}-${from + 1}`)).toEqual({
        from,
        below: from + 1,
      });
    }
  });

  it('reads 10 as the top band, 10 alone', () => {
    expect(parseRatingBand('10')).toEqual({ from: 10 });
  });
});

describe('parseRatingBand: no band', () => {
  it('reads an absent, empty or blank value as none', () => {
    expect(parseRatingBand(null)).toBeUndefined();
    expect(parseRatingBand('')).toBeUndefined();
    expect(parseRatingBand('   ')).toBeUndefined();
  });

  it('reads a log-82 floor such as 7.5, or a bare 8, as none', () => {
    expect(parseRatingBand('7.5')).toBeUndefined();
    expect(parseRatingBand('8')).toBeUndefined();
  });

  it('reads a band no chip offers, or a backwards one, as none', () => {
    expect(parseRatingBand('4-5.5')).toBeUndefined();
    expect(parseRatingBand('6-4')).toBeUndefined();
    expect(parseRatingBand('4-8')).toBeUndefined();
  });

  it('reads junk as none', () => {
    expect(parseRatingBand('x')).toBeUndefined();
    expect(parseRatingBand('four stars')).toBeUndefined();
    expect(parseRatingBand('4-')).toBeUndefined();
    expect(parseRatingBand('-')).toBeUndefined();
  });
});

describe('ratingBandParam', () => {
  it('writes a band as from-below and the top band as its floor alone', () => {
    expect(ratingBandParam({ from: 6, below: 8 })).toBe('6-8');
    expect(ratingBandParam({ from: 10 })).toBe('10');
  });

  it('writes every chip as parseRatingBand reads it back', () => {
    for (const band of [...WHOLE_STAR_BANDS, ...HALF_STAR_BANDS]) {
      expect(parseRatingBand(ratingBandParam(band))).toEqual(band);
    }
  });
});
