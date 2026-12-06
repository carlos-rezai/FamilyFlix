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

// Rating bands, Phase 3 (issue #780): under **Half-star bands** the rows are
// `5`, `4.5` … `0`, with no `+` and no trailing `.0`. A band from the other
// mode marks no row, and still names itself on the pill.

/** The half-star rows paired with the band each one reports. */
const HALF_STAR_ROWS: readonly (readonly [string, RatingBand | undefined])[] = [
  [ALL_RATINGS, undefined],
  ['5', { from: 10 }],
  ['4.5', { from: 9, below: 10 }],
  ['4', { from: 8, below: 9 }],
  ['3.5', { from: 7, below: 8 }],
  ['3', { from: 6, below: 7 }],
  ['2.5', { from: 5, below: 6 }],
  ['2', { from: 4, below: 5 }],
  ['1.5', { from: 3, below: 4 }],
  ['1', { from: 2, below: 3 }],
  ['0.5', { from: 1, below: 2 }],
  ['0', { from: 0, below: 1 }],
];

/** The half-star options built for a given band, with nothing listening. */
const halfOptionsFor = (band?: RatingBand) =>
  ratingOptions(band, true, () => undefined);

describe('ratingOptions: the half-star rows', () => {
  it('lists All ratings first, then 5, 4.5 down to 0', () => {
    expect(halfOptionsFor().map((option) => option.label)).toEqual(
      HALF_STAR_ROWS.map(([label]) => label)
    );
  });

  it('prints no plus and no trailing .0 on any row', () => {
    for (const { label } of halfOptionsFor()) {
      expect(label).not.toMatch(/\+/);
      expect(label).not.toMatch(/\.0$/);
    }
  });

  it('reports the band each row stands for, and none for All ratings', () => {
    for (const [label, band] of HALF_STAR_ROWS) {
      const onSelect = vi.fn<(band: RatingBand | undefined) => void>();
      const option = ratingOptions({ from: 5, below: 6 }, true, onSelect).find(
        (candidate) => candidate.label === label
      );

      option?.onSelect();

      expect(onSelect).toHaveBeenCalledWith(band);
    }
  });

  it('marks the row for the band held, All ratings for none, and that row alone', () => {
    for (const [label, band] of HALF_STAR_ROWS) {
      const selected = halfOptionsFor(band).filter((option) => option.selected);

      expect(selected.map((option) => option.label)).toEqual([label]);
    }
  });
});

describe('ratingOptions: a band from the other mode', () => {
  it('marks no row in half-star mode for a whole-star band, and the pill still names it', () => {
    const band: RatingBand = { from: 6, below: 8 };

    expect(halfOptionsFor(band).filter((option) => option.selected)).toEqual(
      []
    );
    expect(ratingLabel(band)).toBe('3+');
  });

  it('marks no row in whole-star mode for a half-star band, and the pill still names it', () => {
    const band: RatingBand = { from: 5, below: 6 };

    expect(optionsFor(band).filter((option) => option.selected)).toEqual([]);
    expect(ratingLabel(band)).toBe('2.5');
  });
});

describe('ratingLabel: the half-star bands', () => {
  it('names each half-star band, and All ratings for none', () => {
    for (const [label, band] of HALF_STAR_ROWS) {
      expect(ratingLabel(band)).toBe(label);
    }
  });
});
