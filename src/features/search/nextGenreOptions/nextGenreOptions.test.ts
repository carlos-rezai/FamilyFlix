import { describe, it, expect, vi } from 'vitest';

import { nextGenreOptions } from './nextGenreOptions';
import type { GenreListPayload } from '@/types';

// 80, Second genre, Phase 2 (issue #752): a **Then pill**'s rows. _Any_ with
// the chain's total, then the **Next genres** with their counts, busiest first
// then A to Z, as `genreOptions` orders the Genre dropdown.

const NEXT: GenreListPayload = {
  total: 9,
  genres: [
    { id: 'g3', name: 'Drama', count: 2 },
    { id: 'g2', name: 'Comedy', count: 4 },
    { id: 'g1', name: 'Action', count: 2 },
  ],
};

const rows = (picked: string | undefined) =>
  nextGenreOptions(NEXT, picked, () => undefined).map(
    ({ label, count, selected }) => ({ label, count, selected })
  );

describe('nextGenreOptions', () => {
  it.each([
    [
      'nothing picked',
      undefined,
      [
        { label: 'Any', count: 9, selected: true },
        { label: 'Comedy', count: 4, selected: false },
        { label: 'Action', count: 2, selected: false },
        { label: 'Drama', count: 2, selected: false },
      ],
    ],
    [
      'Comedy picked',
      'Comedy',
      [
        { label: 'Any', count: 9, selected: false },
        { label: 'Comedy', count: 4, selected: true },
        { label: 'Action', count: 2, selected: false },
        { label: 'Drama', count: 2, selected: false },
      ],
    ],
  ])('draws Any then the Next genres: %s', (_name, picked, expected) => {
    expect(rows(picked)).toEqual(expected);
  });

  it('answers Any alone for an empty list', () => {
    expect(
      nextGenreOptions(
        { total: 0, genres: [] },
        undefined,
        () => undefined
      ).map((row) => row.label)
    ).toEqual(['Any']);
  });

  it('picks the genre a row names, and the empty pick for Any', () => {
    const onPick = vi.fn<(genre: string) => void>();
    const options = nextGenreOptions(NEXT, 'Comedy', onPick);

    options.find((row) => row.label === 'Drama')?.onSelect();
    options.find((row) => row.label === 'Any')?.onSelect();

    expect(onPick.mock.calls).toEqual([['Drama'], ['']]);
  });

  it('never touches the payload it was handed', () => {
    const before = NEXT.genres.map((genre) => genre.name);

    nextGenreOptions(NEXT, undefined, () => undefined);

    expect(NEXT.genres.map((genre) => genre.name)).toEqual(before);
  });
});
