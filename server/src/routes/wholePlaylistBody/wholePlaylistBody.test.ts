// @vitest-environment node
//
// 89, Playlists, the refactor (issue #860): the body that puts a whole
// **Playlist** back. What the route does with it is asserted in
// `routes.playlists.test.ts`.

import { describe, expect, it } from 'vitest';

import { wholePlaylistBody } from './wholePlaylistBody';

const SENTENCE =
  'Body must be a whole playlist: { id, name, loop, items, cursor, lastPlayedAt, continueRemovedAt, createdAt }';
const PLAYED = '2026-12-02T20:00:00.000Z';

const WHOLE = {
  id: 'p1',
  name: 'Friday',
  loop: true,
  items: [{ kind: 'movie', movieId: 'heat' }],
  cursor: { itemKey: 'movie:heat', episodeId: null },
  lastPlayedAt: PLAYED,
  continueRemovedAt: PLAYED,
  createdAt: '2026-12-01T20:00:00.000Z',
};

describe('wholePlaylistBody', () => {
  it('reads a whole playlist, its known fields only', () => {
    expect(wholePlaylistBody({ ...WHOLE, titleCount: 1 })).toEqual({
      ok: true,
      value: WHOLE,
    });
  });

  it('reads one never played', () => {
    const fresh = {
      ...WHOLE,
      cursor: null,
      lastPlayedAt: null,
      continueRemovedAt: null,
    };

    expect(wholePlaylistBody(fresh)).toEqual({ ok: true, value: fresh });
  });

  it.each([
    ['no id', { id: undefined }],
    ['no loop', { loop: undefined }],
    ['a loop that is a number', { loop: 1 }],
    ['no cursor', { cursor: undefined }],
    ['a cursor with no item key', { cursor: { episodeId: null } }],
    ['no last played stamp', { lastPlayedAt: undefined }],
    ['a last played day with no time', { lastPlayedAt: '2026-12-02' }],
    ['a removal stamp in words', { continueRemovedAt: 'yesterday' }],
    ['no created stamp', { createdAt: null }],
    ['a created stamp with no zone', { createdAt: '2026-12-01T20:00:00.000' }],
  ])('refuses %s', (_label, change) => {
    expect(wholePlaylistBody({ ...WHOLE, ...change })).toEqual({
      ok: false,
      error: SENTENCE,
    });
  });

  it('refuses a missing body, a blank name and an item named twice, as a new playlist’s are', () => {
    const [heat] = WHOLE.items;
    const errorOf = (body: unknown) => {
      const read = wholePlaylistBody(body);
      return read.ok ? null : read.error;
    };

    expect(errorOf(undefined)).toMatch(/^Body must be \{ name: string/);
    expect(errorOf({ ...WHOLE, name: ' ' })).toBe('Give the playlist a name.');
    expect(errorOf({ ...WHOLE, items: [heat, heat] })).toBe(
      'Item named twice: movie:heat'
    );
  });
});
