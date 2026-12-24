// @vitest-environment node
//
// 89, Playlists, the refactor (issue #860): the body that makes a **Playlist**,
// `{ name, items }`. What the route does with it is asserted in
// `routes.playlists.test.ts`.

import { describe, expect, it } from 'vitest';

import { playlistBody } from './playlistBody';

const SENTENCE =
  'Body must be { name: string, items: movies, series or seasons by id }';
const HEAT = { kind: 'movie', movieId: 'heat' };

describe('playlistBody', () => {
  it('reads the name trimmed and the items in order, and nothing else', () => {
    const harbor = { kind: 'series', seriesId: 'harbor' };

    expect(
      playlistBody({ name: ' Friday ', items: [harbor, HEAT], loop: true })
    ).toEqual({ ok: true, value: { name: 'Friday', items: [harbor, HEAT] } });
  });

  it('reads an empty list', () => {
    expect(playlistBody({ name: 'Friday', items: [] })).toEqual({
      ok: true,
      value: { name: 'Friday', items: [] },
    });
  });

  it.each([
    ['a missing body', undefined],
    ['a body that is not an object', 'Friday'],
    ['no name', { items: [] }],
    ['a name that is not a string', { name: 7, items: [] }],
    ['no items', { name: 'Friday' }],
    ['items that are not a list', { name: 'Friday', items: HEAT }],
    ['an item that is not one', { name: 'Friday', items: [HEAT, 'heat'] }],
  ])('refuses %s by its shape', (_label, body) => {
    expect(playlistBody(body)).toEqual({ ok: false, error: SENTENCE });
  });

  it('refuses a blank name in the dialog’s own words', () => {
    expect(playlistBody({ name: '  ', items: [] })).toEqual({
      ok: false,
      error: 'Give the playlist a name.',
    });
  });

  it('refuses an item named twice', () => {
    expect(playlistBody({ name: 'Friday', items: [HEAT, HEAT] })).toEqual({
      ok: false,
      error: 'Item named twice: movie:heat',
    });
  });
});
