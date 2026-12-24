// @vitest-environment node
//
// 89, Playlists, the refactor (issue #860): `value` off a body of any shape,
// for the readers of a playlist's name and its cursor.

import { describe, expect, it } from 'vitest';

import { bodyValue } from './bodyValue';

describe('bodyValue', () => {
  it.each(['Friday', 7, null, { itemKey: 'movie:heat' }])(
    'answers the value %j',
    (value) => {
      expect(bodyValue({ value })).toBe(value);
    }
  );

  it.each([undefined, null, 'Friday', 7, {}, { name: 'Friday' }])(
    'answers undefined for the body %j',
    (body) => {
      expect(bodyValue(body)).toBeUndefined();
    }
  );
});
