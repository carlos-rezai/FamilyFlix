import { describe, it, expect } from 'vitest';

import * as utils from '@/utils';
import { toScoreLabel } from './toScoreLabel';

/**
 * 82, Precise ratings, Phase 3 (issue #773): the **Score label**, a 0–100
 * percent printed as points out of ten to one decimal. It replaces
 * `toStarLabel`, so a 6.6 and a 7.4 print apart instead of both reading
 * `3.5`.
 */
describe('toScoreLabel', () => {
  it('prints a percent as points to one decimal', () => {
    expect(toScoreLabel(54)).toBe('5.4');
  });

  it('keeps the trailing nought on a whole point', () => {
    expect(toScoreLabel(70)).toBe('7.0');
  });

  it('prints a stored nought as 0.0', () => {
    expect(toScoreLabel(0)).toBe('0.0');
  });

  it('prints the top of the scale as 10.0', () => {
    expect(toScoreLabel(100)).toBe('10.0');
  });

  it('prints a float carrying binary noise as its one-decimal value', () => {
    expect(toScoreLabel(66.00000000000001)).toBe('6.6');
  });

  it('is the only label: toStarLabel is gone from the utils', () => {
    expect('toStarLabel' in utils).toBe(false);
    expect('toScoreLabel' in utils).toBe(true);
  });
});
