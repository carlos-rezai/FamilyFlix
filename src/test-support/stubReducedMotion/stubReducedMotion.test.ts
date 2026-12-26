import { afterEach, describe, expect, it, vi } from 'vitest';

import { prefersReducedMotion } from '@/utils';
import { stubReducedMotion } from './stubReducedMotion';

/** 93, Motion, the refactor (issue #909). */

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('stubReducedMotion', () => {
  it('has the system ask for reduced motion', () => {
    expect(prefersReducedMotion()).toBe(false);

    stubReducedMotion();

    expect(prefersReducedMotion()).toBe(true);
  });

  it('says no to every other query', () => {
    stubReducedMotion();

    expect(window.matchMedia('(hover: hover)').matches).toBe(false);
  });
});
