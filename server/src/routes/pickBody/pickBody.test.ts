// @vitest-environment node
//
// 85, Library tree, the refactor (issue #804): `pickBody(value)`, a **Pick**
// read off a request's body for a route, over `parseTitlePick`: an object of
// `movieIds` and `seriesIds`, each a list of non-empty ids, together naming
// one title at least, else the sentence a `400` says. Anything beyond the two
// lists is left behind. `POST /api/export`'s `pick` and the bulk routes'
// bodies are read through it.

import { describe, expect, it } from 'vitest';

import { pickBody } from './pickBody';

const MALFORMED = 'A pick names its movies and series';
const EMPTY = 'A pick names a title';

describe('pickBody', () => {
  it('reads a Pick of movies and series', () => {
    expect(pickBody({ movieIds: ['m1', 'm2'], seriesIds: ['s1'] })).toEqual({
      ok: true,
      value: { movieIds: ['m1', 'm2'], seriesIds: ['s1'] },
    });
  });

  it('reads a Pick of movies alone, and of series alone', () => {
    expect(pickBody({ movieIds: ['m1'], seriesIds: [] })).toEqual({
      ok: true,
      value: { movieIds: ['m1'], seriesIds: [] },
    });
    expect(pickBody({ movieIds: [], seriesIds: ['s1'] })).toEqual({
      ok: true,
      value: { movieIds: [], seriesIds: ['s1'] },
    });
  });

  it('leaves behind anything beyond the two lists', () => {
    expect(
      pickBody({ movieIds: ['m1'], seriesIds: [], scope: 'everything' })
    ).toEqual({ ok: true, value: { movieIds: ['m1'], seriesIds: [] } });
  });

  it('refuses a body that is not an object', () => {
    for (const body of [null, undefined, 'm1', 7, ['m1']]) {
      expect(pickBody(body)).toEqual({ ok: false, error: MALFORMED });
    }
  });

  it('refuses a missing or non-list movieIds or seriesIds', () => {
    for (const body of [
      { seriesIds: ['s1'] },
      { movieIds: ['m1'] },
      { movieIds: 'm1', seriesIds: [] },
      { movieIds: [], seriesIds: { s1: true } },
    ]) {
      expect(pickBody(body)).toEqual({ ok: false, error: MALFORMED });
    }
  });

  it('refuses an id that is not a string, or is empty', () => {
    expect(pickBody({ movieIds: [1], seriesIds: [] })).toEqual({
      ok: false,
      error: MALFORMED,
    });
    expect(pickBody({ movieIds: [], seriesIds: [''] })).toEqual({
      ok: false,
      error: MALFORMED,
    });
  });

  it('refuses two empty lists', () => {
    expect(pickBody({ movieIds: [], seriesIds: [] })).toEqual({
      ok: false,
      error: EMPTY,
    });
  });
});
