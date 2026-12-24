// @vitest-environment node
//
// 89, Playlists, the refactor (issue #860): the body that writes a playlist's
// whole list, `{ items }`. What the route does with it is asserted in
// `routes.playlists.test.ts`.

import { describe, expect, it } from 'vitest';

import { playlistItemsBody } from './playlistItemsBody';

const SENTENCE = 'Body must be { items: movies, series or seasons by id }';
const HEAT = { kind: 'movie', movieId: 'heat' };
const HARBOR = { kind: 'series', seriesId: 'harbor' };
const SEASON_1 = { kind: 'season', seriesId: 'harbor', season: 1 };

describe('playlistItemsBody', () => {
  it('reads the three kinds in order, their known fields only', () => {
    expect(
      playlistItemsBody({
        items: [
          { ...HEAT, title: 'Heat', seriesId: 'x' },
          { ...HARBOR, season: 2 },
          { ...SEASON_1, movieId: 'x' },
        ],
      })
    ).toEqual({ ok: true, value: [HEAT, HARBOR, SEASON_1] });
  });

  it('reads an empty list', () => {
    expect(playlistItemsBody({ items: [] })).toEqual({ ok: true, value: [] });
  });

  it('reads Season 0, the specials', () => {
    const specials = { ...SEASON_1, season: 0 };

    expect(playlistItemsBody({ items: [specials] })).toEqual({
      ok: true,
      value: [specials],
    });
  });

  it.each([
    ['a missing body', undefined],
    ['a body that is not an object', 7],
    ['no list', {}],
    ['a list that is not one', { items: HEAT }],
    ['an item that is null', { items: [null] }],
    ['a kind it does not know', { items: [{ ...HEAT, kind: 'episode' }] }],
    ['a movie with no id', { items: [{ kind: 'movie' }] }],
    ['a movie with an empty id', { items: [{ kind: 'movie', movieId: '' }] }],
    ['a series with no id', { items: [{ kind: 'series' }] }],
    ['a season with no series', { items: [{ kind: 'season', season: 1 }] }],
    ['a season with no number', { items: [{ ...SEASON_1, season: null }] }],
    ['a season in words', { items: [{ ...SEASON_1, season: '1' }] }],
    ['a season below 0', { items: [{ ...SEASON_1, season: -1 }] }],
    ['a broken season', { items: [{ ...SEASON_1, season: 1.5 }] }],
    ['one bad item among good', { items: [HEAT, {}] }],
  ])('refuses %s', (_label, body) => {
    expect(playlistItemsBody(body)).toEqual({ ok: false, error: SENTENCE });
  });

  it('refuses an item named twice, by its key', () => {
    expect(playlistItemsBody({ items: [SEASON_1, HEAT, SEASON_1] })).toEqual({
      ok: false,
      error: 'Item named twice: season:harbor:1',
    });
  });

  it('takes a series beside one of its seasons', () => {
    expect(playlistItemsBody({ items: [HARBOR, SEASON_1] }).ok).toBe(true);
  });
});
