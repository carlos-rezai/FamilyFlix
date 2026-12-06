import { describe, it, expect } from 'vitest';

import * as utils from '@/utils';
import { toPercentLabel } from './toPercentLabel';

/**
 * 83, Rating bands, Phase 3 (issue #780): the **Percent label**, a 0–100
 * percent printed whole with a `%`, what a Poster card prints under
 * **Half-star bands** in place of the **Score label**.
 */
describe('toPercentLabel', () => {
  it('prints a percent whole, with the sign', () => {
    expect(toPercentLabel(87)).toBe('87%');
  });

  it('prints a whole point as its percent, with no decimal', () => {
    expect(toPercentLabel(70)).toBe('70%');
  });

  it('prints a stored nought as 0%', () => {
    expect(toPercentLabel(0)).toBe('0%');
  });

  it('prints the top of the scale as 100%', () => {
    expect(toPercentLabel(100)).toBe('100%');
  });

  it('rounds a float carrying binary noise to the whole percent', () => {
    expect(toPercentLabel(86.99999)).toBe('87%');
  });

  it('sits in the utils beside toScoreLabel', () => {
    expect('toPercentLabel' in utils).toBe(true);
    expect('toScoreLabel' in utils).toBe(true);
  });
});
