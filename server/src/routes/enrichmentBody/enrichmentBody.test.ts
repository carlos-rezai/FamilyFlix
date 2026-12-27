// @vitest-environment node
//
// 23 — Enrichment refactor (issue #214), Group 2: the start body is the
// route's to read.
//
// `POST /api/enrichment` and _Apply choices_ parse their own bodies before the
// domain is called, as the pick, the search and `POST /import` already did. A
// pure function answers the refusal rather than sending it, `movieFormBody`'s
// precedent, so each `400`'s sentence is asserted here as a value.

import { describe, expect, it } from 'vitest';

import { ENRICH_FIELDS, type StartEnrichment } from '@/types';
import {
  conflictChoicesBody,
  decisionIdsBody,
  seasonPosterBody,
  startEnrichmentBody,
} from './enrichmentBody';

const SINGLE: StartEnrichment = {
  scope: 'single',
  movieId: 'm1',
  fields: [...ENRICH_FIELDS],
};

const PICKED: StartEnrichment = {
  scope: 'picked',
  movieIds: ['m1'],
  seriesIds: ['s1'],
  fields: [...ENRICH_FIELDS],
};

describe('startEnrichmentBody: what it reads', () => {
  it('reads a Pick’s run', () => {
    expect(startEnrichmentBody(PICKED)).toEqual({ ok: true, value: PICKED });
  });

  it('reads a single-title Fetch details with its movie', () => {
    expect(startEnrichmentBody(SINGLE)).toEqual({ ok: true, value: SINGLE });
  });

  // 38 — Title editing (issue #305): a single-title Fetch details may name a
  // series.
  it('reads a single-title Fetch details with its series', () => {
    const { movieId: _movieId, ...rest } = SINGLE;
    const body = { ...rest, seriesId: 's1' };

    expect(startEnrichmentBody(body)).toEqual({ ok: true, value: body });
  });

  it('reads a run with no chip on', () => {
    expect(startEnrichmentBody({ ...SINGLE, fields: [] })).toEqual({
      ok: true,
      value: { ...SINGLE, fields: [] },
    });
  });

  it('carries nothing the body said beyond the options', () => {
    const read = startEnrichmentBody({ ...SINGLE, extra: 1 });

    expect(read.ok && Object.keys(read.value).sort()).toEqual([
      'fields',
      'movieId',
      'scope',
    ]);
  });
});

describe('startEnrichmentBody: each refusal keeps its sentence', () => {
  it.each([
    ['no body', undefined, 'Body must be an object'],
    ['a null body', null, 'Body must be an object'],
    ['a string body', 'single', 'Body must be an object'],
    ['an unknown scope', { ...SINGLE, scope: 'some' }, 'Unknown scope'],
    ['no scope', { ...SINGLE, scope: undefined }, 'Unknown scope'],
    [
      'a single Fetch details with no movie',
      { ...SINGLE, movieId: undefined },
      'A single-title Fetch details names its movie or series',
    ],
    [
      'a single Fetch details with an empty movie id',
      { ...SINGLE, movieId: '' },
      'A single-title Fetch details names its movie or series',
    ],
    [
      'a Pick’s run naming a movie',
      { ...PICKED, movieId: 'm1' },
      'Only a single-title Fetch details names a movie',
    ],
    [
      'a single Fetch details with an empty series id',
      { ...SINGLE, movieId: undefined, seriesId: '' },
      'A single-title Fetch details names its movie or series',
    ],
    [
      'a single Fetch details naming both a movie and a series',
      { ...SINGLE, seriesId: 's1' },
      'A single-title Fetch details names one title',
    ],
    [
      'a Pick’s run naming a series',
      { ...PICKED, seriesId: 's1' },
      'Only a single-title Fetch details names a series',
    ],
    [
      'fields that are not a list',
      { ...SINGLE, fields: 'synopsis' },
      'Unknown field',
    ],
    [
      'an unknown field',
      { ...SINGLE, fields: ['synopsis', 'trailer'] },
      'Unknown field',
    ],
  ])('refuses %s', (_name, body, error) => {
    expect(startEnrichmentBody(body)).toEqual({ ok: false, error });
  });

  it('answers the first refusal for a body wrong in two ways', () => {
    expect(
      startEnrichmentBody({ scope: 'single', fields: ['trailer'] })
    ).toEqual({
      ok: false,
      error: 'A single-title Fetch details names its movie or series',
    });
  });
});

// 94, Library sync, Phase 13 (issue #925): _Just what was added_ is gone.
describe('startEnrichmentBody: the retired added scope', () => {
  it('is refused as any scope it doesn’t know, whatever its since', () => {
    const since = '2026-10-28T09:00:00.000Z';

    expect(startEnrichmentBody({ ...SINGLE, scope: 'added', since })).toEqual(
      startEnrichmentBody({ ...SINGLE, scope: 'elsewhere' })
    );
  });
});

describe('conflictChoicesBody', () => {
  it('reads a map of field to side', () => {
    const choices = { synopsis: 'tmdb', year: 'mine' };

    expect(conflictChoicesBody({ choices })).toEqual({
      ok: true,
      value: choices,
    });
  });

  it('reads an empty map — Keep all mine by another name', () => {
    expect(conflictChoicesBody({ choices: {} })).toEqual({
      ok: true,
      value: {},
    });
  });

  it.each([
    ['no body', undefined],
    ['no choices', {}],
    ['null choices', { choices: null }],
    ['a list of choices', { choices: ['tmdb'] }],
    ['a side that is neither', { choices: { synopsis: 'theirs' } }],
  ])('refuses %s', (_name, body) => {
    expect(conflictChoicesBody(body)).toEqual({
      ok: false,
      error: 'Choices map each field to a side',
    });
  });
});

// 41 — Review at scale, Phase 6 (issue #362): _Skip all_'s body, the ids of
// the Decisions to let go — read here, each refusal a sentence.
describe('decisionIdsBody', () => {
  it('reads a list of Decision ids, in order', () => {
    expect(decisionIdsBody({ ids: ['d2', 'd1'] })).toEqual({
      ok: true,
      value: ['d2', 'd1'],
    });
  });

  it.each([
    ['no body', undefined],
    ['no ids', {}],
    ['an empty list', { ids: [] }],
    ['a string, not a list', { ids: 'd1' }],
    ['a list holding a number', { ids: ['d1', 2] }],
  ])('refuses %s in a sentence', (_, body) => {
    const read = decisionIdsBody(body);

    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(read.error).toMatch(/^[A-Z].*\.$/);
  });
});

// 42 — Review at scale refactor (issue #366), Group 2: a **Season choice**'s
// body is read here, so the domain is handed a string. Whether the season
// offers the path is the domain's to say.
describe('seasonPosterBody', () => {
  it('reads the TMDB path', () => {
    expect(seasonPosterBody({ path: '/s02-a.jpg' })).toEqual({
      ok: true,
      value: { path: '/s02-a.jpg' },
    });
  });

  it.each([
    ['no body', undefined],
    ['no path', {}],
    ['a null path', { path: null }],
    ['a path that is not a string', { path: 7 }],
  ])('refuses %s in a sentence', (_, body) => {
    const read = seasonPosterBody(body);

    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(read.error).toMatch(/^[A-Z].*\.$/);
  });
});
