// @vitest-environment node
//
// 89, Playlists, the refactor (issue #860): the body that moves a **Playlist
// cursor**, `{ value }`. What the route does with it is asserted in
// `routes.playlists.test.ts`.

import { describe, expect, it } from 'vitest';

import { playlistCursorBody } from './playlistCursorBody';

const SENTENCE =
  'Body must be { value: { itemKey: string, episodeId: string | null } | null }';

describe('playlistCursorBody', () => {
  it.each([
    ['a movie', { itemKey: 'movie:heat', episodeId: null }],
    ['an episode', { itemKey: 'season:harbor:1', episodeId: 's1e2' }],
  ])('reads a cursor on %s, its known fields only', (_label, cursor) => {
    expect(playlistCursorBody({ value: { ...cursor, seconds: 90 } })).toEqual({
      ok: true,
      value: cursor,
    });
  });

  it('reads null, the cursor cleared', () => {
    expect(playlistCursorBody({ value: null })).toEqual({
      ok: true,
      value: null,
    });
  });

  it.each([
    ['a missing body', undefined],
    ['a body that is null', null],
    ['no value', {}],
    ['a value that is not an object', { value: 'movie:heat' }],
    ['no item key', { value: { episodeId: null } }],
    ['an empty item key', { value: { itemKey: '', episodeId: null } }],
    ['no episode id', { value: { itemKey: 'movie:heat' } }],
    ['an empty episode id', { value: { itemKey: 'a', episodeId: '' } }],
    [
      'an episode id that is a number',
      { value: { itemKey: 'a', episodeId: 7 } },
    ],
  ])('refuses %s', (_label, body) => {
    expect(playlistCursorBody(body)).toEqual({ ok: false, error: SENTENCE });
  });
});
