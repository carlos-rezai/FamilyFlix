// @vitest-environment node
//
// 89, Playlists, the refactor (issue #860): an id off the wire, for the readers
// of a playlist's items and its cursor.

import { describe, expect, it } from 'vitest';

import { isId } from './isId';

describe('isId', () => {
  it('takes a string', () => {
    expect(isId('heat')).toBe(true);
  });

  it.each(['', 7, null, undefined, {}])('refuses %j', (value) => {
    expect(isId(value)).toBe(false);
  });
});
