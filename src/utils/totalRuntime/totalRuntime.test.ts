import { describe, it, expect } from 'vitest';

import { totalRuntime } from './totalRuntime';

/**
 * 89, Playlists, the refactor (issue #860): how long a playlist is, one rule
 * for the server's read and the page's own redraw.
 */
describe('totalRuntime', () => {
  const total = (...minutes: Array<number | null>) =>
    totalRuntime(minutes.map((runtimeMinutes) => ({ runtimeMinutes })));

  it('adds up the known minutes', () => {
    expect(total(170, 45)).toBe(215);
  });

  it('passes over an unknown one', () => {
    expect(total(170, null, 45)).toBe(215);
  });

  it('is unknown when none is known', () => {
    expect(total(null, null)).toBeNull();
  });

  it('is unknown for nothing at all', () => {
    expect(total()).toBeNull();
  });
});
