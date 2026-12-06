import { describe, it, expect, vi } from 'vitest';

import type { RatingBand } from '@/types';
import { ALL_RATINGS, ratingLabel, ratingOptions } from './ratingOptions';

// Rating bands (issue #779): the whole-star chips, `5`, `4+` … `0+`, under
// All ratings. The half-star chips are not listed yet.

/** The whole-star rows paired with the band each one reports. */
const WHOLE_STAR_ROWS: readonly (readonly [string, RatingBand | undefined])[] =
  [
    [ALL_RATINGS, undefined],
    ['5', { from: 10 }],
    ['4+', { from: 8, below: 10 }],
    ['3+', { from: 6, below: 8 }],
    ['2+', { from: 4, below: 6 }],
    ['1+', { from: 2, below: 4 }],
    ['0+', { from: 0, below: 2 }],
  ];

/** The whole-star options built for a given band, with nothing listening. */
const optionsFor = (band?: RatingBand) =>
  ratingOptions(band, false, () => undefined);

describe('ratingOptions: the whole-star rows', () => {
  it('lists All ratings first, then 5, 4+ down to 0+', () => {
    expect(optionsFor().map((option) => option.label)).toEqual(
      WHOLE_STAR_ROWS.map(([label]) => label)
    );
  });

  it('reports the band each row stands for, and none for All ratings', () => {
    for (const [label, band] of WHOLE_STAR_ROWS) {
      const onSelect = vi.fn<(band: RatingBand | undefined) => void>();
      const option = ratingOptions({ from: 6, below: 8 }, false, onSelect).find(
        (candidate) => candidate.label === label
      );

      option?.onSelect();

      expect(onSelect).toHaveBeenCalledWith(band);
    }
  });
});

describe('ratingOptions: which row reads as chosen', () => {
  it('marks the row for the band held, All ratings for none, and that row alone', () => {
    for (const [label, band] of WHOLE_STAR_ROWS) {
      const selected = optionsFor(band).filter((option) => option.selected);

      expect(selected.map((option) => option.label)).toEqual([label]);
    }
  });
});

describe('ratingLabel: what the pill shows', () => {
  it('names each whole-star band, and All ratings for none', () => {
    for (const [label, band] of WHOLE_STAR_ROWS) {
      expect(ratingLabel(band)).toBe(label);
    }
  });
});
