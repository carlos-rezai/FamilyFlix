import { describe, it, expect } from 'vitest';

import { genreChainLabel } from './genreChainLabel';

/**
 * 80, Second genre, Phase 5 (issue #755), and Genre with (issue #760): a
 * **Genre chain** as the grid's empty states name it, read the way the
 * **Then pills** are captioned: the Genre, _with_ the first pick, _and_ the
 * second.
 */
describe('genreChainLabel', () => {
  it.each([
    [['Horror'], 'Horror'],
    [['Horror', 'Comedy'], 'Horror with Comedy'],
    [['Science Fiction', 'Drama'], 'Science Fiction with Drama'],
    [['Horror', 'Comedy', 'Drama'], 'Horror with Comedy and Drama'],
    [
      ['Drama', 'Crime', 'Science Fiction'],
      'Drama with Crime and Science Fiction',
    ],
  ])('reads %j as %s', (chain, label) => {
    expect(genreChainLabel(chain)).toBe(label);
  });
});
