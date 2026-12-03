import { describe, it, expect } from 'vitest';

import { genreChain } from './genreChain';

describe('genreChain', () => {
  it('is the Genre alone when nothing is picked', () => {
    expect(genreChain('Horror', {})).toEqual(['Horror']);
  });

  it('adds the Second genre after the Genre', () => {
    expect(genreChain('Horror', { second: 'Comedy' })).toEqual([
      'Horror',
      'Comedy',
    ]);
  });

  it('adds the Third genre after the second', () => {
    expect(
      genreChain('Horror', { second: 'Comedy', third: 'Romance' })
    ).toEqual(['Horror', 'Comedy', 'Romance']);
  });

  it('drops a third without a second, since the chain cannot skip a rank', () => {
    expect(genreChain('Horror', { third: 'Romance' })).toEqual(['Horror']);
  });
});
