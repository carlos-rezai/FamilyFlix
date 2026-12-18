import { describe, it, expect } from 'vitest';

import { spellCount } from './spellCount';

/**
 * 85, Library tree, the refactor (issue #804): a count and its word, spelled
 * once. `spellCount(count, word, plural?)` writes the count with `en-US`
 * separators and the word in the singular for one, else in the plural (the
 * word and an `s`, unless a plural is given), so the tree's summary, its pill
 * and its chips, and its hosts' counts all read alike.
 */
describe('spellCount', () => {
  it('writes one in the singular', () => {
    expect(spellCount(1, 'title')).toBe('1 title');
  });

  it('writes more than one in the plural', () => {
    expect(spellCount(2, 'title')).toBe('2 titles');
  });

  it('writes a thousand and over with its separators', () => {
    expect(spellCount(1439, 'title')).toBe('1,439 titles');
    expect(spellCount(10000, 'title')).toBe('10,000 titles');
  });

  it('writes none in the plural', () => {
    expect(spellCount(0, 'title')).toBe('0 titles');
  });

  it('takes a plural for a word whose plural is not its word and an s', () => {
    expect(spellCount(1, 'series', 'series')).toBe('1 series');
    expect(spellCount(6, 'series', 'series')).toBe('6 series');
  });
});
