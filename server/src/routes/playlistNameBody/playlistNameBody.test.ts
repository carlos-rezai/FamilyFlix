// @vitest-environment node
//
// 89, Playlists, the refactor (issue #860): the body that renames a playlist,
// `{ value }`. What the route does with it is asserted in
// `routes.playlists.test.ts`.

import { describe, expect, it } from 'vitest';

import { playlistNameBody } from './playlistNameBody';

describe('playlistNameBody', () => {
  it('reads the name trimmed', () => {
    expect(playlistNameBody({ value: '  Friday night ', id: 'p1' })).toEqual({
      ok: true,
      value: 'Friday night',
    });
  });

  it.each([
    ['a missing body', undefined],
    ['a body that is null', null],
    ['a body that is not an object', 'Friday'],
    ['no value', { name: 'Friday' }],
    ['a value that is not a string', { value: 7 }],
    ['a value of null', { value: null }],
  ])('refuses %s by its shape', (_label, body) => {
    expect(playlistNameBody(body)).toEqual({
      ok: false,
      error: 'Body must be { value: string }',
    });
  });

  it.each(['', '   '])('refuses the blank name “%s” in words', (value) => {
    expect(playlistNameBody({ value })).toEqual({
      ok: false,
      error: 'Give the playlist a name.',
    });
  });
});
