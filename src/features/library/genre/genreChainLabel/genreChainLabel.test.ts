import { describe, it, expect } from 'vitest';

import { genreChainLabel } from './genreChainLabel';

/**
 * 80, Second genre, Phase 5 (issue #755): a **Genre chain** as the grid's
 * empty states name it. The Genre, then each pick after it, joined the way the
 * Then pills read left to right.
 */
describe('genreChainLabel', () => {
  it.each([
    [['Horror', 'Comedy'], 'Horror, then Comedy'],
    [['Science Fiction', 'Drama'], 'Science Fiction, then Drama'],
    [['Horror', 'Comedy', 'Drama'], 'Horror, then Comedy, then Drama'],
    [
      ['Drama', 'Crime', 'Science Fiction'],
      'Drama, then Crime, then Science Fiction',
    ],
  ])('reads %j as %s', (chain, label) => {
    expect(genreChainLabel(chain)).toBe(label);
  });
});
