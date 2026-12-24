import { describe, expect, it } from 'vitest';

import { isLiveRun } from './isLiveRun';

/**
 * 90, Drive handover, the refactor (issue #877): whether a run is still going,
 * one rule for an import and a **Sync**, asked by the server and the client.
 */
describe('isLiveRun', () => {
  it('is false for no run', () => {
    expect(isLiveRun(null)).toBe(false);
  });

  it('is false for a run in review', () => {
    expect(isLiveRun({ phase: 'review' })).toBe(false);
  });

  it.each(['scanning', 'importing'] as const)(
    'is true for an import that is %s',
    (phase) => {
      expect(isLiveRun({ phase })).toBe(true);
    }
  );

  it('is true for a Sync that is running', () => {
    expect(isLiveRun({ phase: 'running' })).toBe(true);
  });
});
