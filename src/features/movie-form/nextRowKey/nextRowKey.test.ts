import { describe, expect, it } from 'vitest';

import { nextRowKey } from './nextRowKey';

describe('nextRowKey', () => {
  it('names the row’s kind, and never answers the same key twice', () => {
    const keys = [
      nextRowKey('episode'),
      nextRowKey('episode'),
      nextRowKey('subtitle'),
    ];

    expect(keys[0]).toMatch(/^episode-\d+$/);
    expect(keys[2]).toMatch(/^subtitle-\d+$/);
    expect(new Set(keys).size).toBe(3);
  });
});
