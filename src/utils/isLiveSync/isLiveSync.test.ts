import { describe, expect, it } from 'vitest';

import { isLiveSync } from './isLiveSync';

describe('isLiveSync', () => {
  it.each([
    ['first', true],
    ['second', true],
    ['cancelled', false],
    ['finished', false],
  ] as const)('answers a run in %s with %s', (phase, live) => {
    expect(isLiveSync({ phase })).toBe(live);
  });

  it('answers no run with false', () => {
    expect(isLiveSync(null)).toBe(false);
  });
});
