// @vitest-environment node
//
// 89, Playlists, the refactor (issue #860): a stamp off the wire, as the watch
// states' reader and the whole playlist's judge it.

import { describe, expect, it } from 'vitest';

import { isIsoStamp } from './isIsoStamp';

describe('isIsoStamp', () => {
  it('takes what toISOString writes', () => {
    expect(isIsoStamp('2026-12-01T20:00:00.000Z')).toBe(true);
  });

  it.each([
    ['a day with no time', '2026-12-01'],
    ['a stamp with no milliseconds', '2026-12-01T20:00:00Z'],
    ['a stamp in another zone', '2026-12-01T20:00:00.000+01:00'],
    ['a day there is not', '2026-02-30T20:00:00.000Z'],
    ['words', 'yesterday'],
    ['a number', 1764619200000],
    ['null', null],
    ['nothing', undefined],
  ])('refuses %s', (_label, value) => {
    expect(isIsoStamp(value)).toBe(false);
  });
});
