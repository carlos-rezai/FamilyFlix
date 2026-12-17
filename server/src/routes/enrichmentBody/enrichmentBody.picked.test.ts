// @vitest-environment node
//
// 85 — Library tree, Phase 8: "Sync a Pick" (issue #801).
//
// The `picked` **Enrichment scope**: `POST /api/enrichment`'s body names the
// **Pick** as `movieIds` and `seriesIds`, split by table, for `picked` and
// only for `picked`. Each list holds ids; together they name at least one
// title. Whether the library holds them is the domain's to say.

import { describe, expect, it } from 'vitest';

import { ENRICH_FIELDS, type StartEnrichment } from '@/types';
import { startEnrichmentBody } from './enrichmentBody';

const LIBRARY: StartEnrichment = {
  scope: 'all',
  fields: [...ENRICH_FIELDS],
};

const PICKED = {
  ...LIBRARY,
  scope: 'picked',
  movieIds: ['m1', 'm2'],
  seriesIds: ['s1'],
};

describe('startEnrichmentBody: a picked Sync', () => {
  it('reads a picked Sync with its movies and series', () => {
    expect(startEnrichmentBody(PICKED)).toEqual({ ok: true, value: PICKED });
  });

  it('reads a Pick of movies alone', () => {
    const body = { ...PICKED, seriesIds: [] };

    expect(startEnrichmentBody(body)).toEqual({ ok: true, value: body });
  });

  it('reads a Pick of series alone', () => {
    const body = { ...PICKED, movieIds: [] };

    expect(startEnrichmentBody(body)).toEqual({ ok: true, value: body });
  });

  it.each([
    [
      'a picked Sync with no lists',
      { ...LIBRARY, scope: 'picked' },
      'A picked Sync names its movies and series',
    ],
    [
      'a picked Sync whose movies are not a list',
      { ...PICKED, movieIds: 'm1' },
      'A picked Sync names its movies and series',
    ],
    [
      'a picked Sync with an empty id',
      { ...PICKED, seriesIds: [''] },
      'A picked Sync names its movies and series',
    ],
    [
      'a picked Sync over nothing',
      { ...PICKED, movieIds: [], seriesIds: [] },
      'A picked Sync names a title',
    ],
    [
      'a picked Sync naming one movie',
      { ...PICKED, movieId: 'm1' },
      'Only a single-title Sync names a movie',
    ],
    [
      'a library Sync naming movies',
      { ...LIBRARY, movieIds: ['m1'] },
      'Only a picked Sync names movies',
    ],
    [
      'a library Sync naming series',
      { ...LIBRARY, seriesIds: ['s1'] },
      'Only a picked Sync names series',
    ],
    [
      'a single-title Sync naming movies',
      { ...LIBRARY, scope: 'single', movieId: 'm1', movieIds: ['m1'] },
      'Only a picked Sync names movies',
    ],
  ])('refuses %s', (_name, body, error) => {
    expect(startEnrichmentBody(body)).toEqual({ ok: false, error });
  });
});
