import { describe, expect, it } from 'vitest';

import { PROBLEM_KINDS } from '@/types';
import { isMatchKind } from './isMatchKind';

describe('isMatchKind', () => {
  it('is true of several and none, and of no other kind', () => {
    expect(PROBLEM_KINDS.filter(isMatchKind)).toEqual(['several', 'none']);
  });
});
