import { describe, it, expect } from 'vitest';

import { toRuntimeLabel } from './toRuntimeLabel';

/**
 * 89, Playlists, Phase 3 (issue #840): the runtime as the app writes it, out
 * of the movie detail's view and shared with the playlists. A zero unit is
 * dropped, and a runtime that leaves no unit is no label at all.
 */
describe('toRuntimeLabel', () => {
  it.each([
    [310, '5h 10m'],
    [128, '2h 8m'],
    [60, '1h'],
    [120, '2h'],
    [59, '59m'],
    [1152, '19h 12m'],
    [6000, '100h'],
  ])('writes %i minutes as %s', (minutes, label) => {
    expect(toRuntimeLabel(minutes)).toBe(label);
  });

  it.each([null, 0])('writes nothing for %s', (minutes) => {
    expect(toRuntimeLabel(minutes)).toBeNull();
  });
});
