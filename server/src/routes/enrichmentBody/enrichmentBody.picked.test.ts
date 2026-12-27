// @vitest-environment node
//
// 85, Library tree, Phase 8 (issue #801): the `picked` **Enrichment scope**:
// `POST /api/enrichment`'s body names the **Pick** as `movieIds` and
// `seriesIds`, split by table, for `picked` and only for `picked`. Each list
// holds ids; together they name at least one title. Whether the library holds
// them is the domain's to say.

import { describe, expect, it } from 'vitest';

import { ENRICH_FIELDS, type StartEnrichment } from '@/types';
import { startEnrichmentBody } from './enrichmentBody';

const SINGLE: StartEnrichment = {
  scope: 'single',
  movieId: 'm1',
  fields: [...ENRICH_FIELDS],
};

const PICKED = {
  fields: [...ENRICH_FIELDS],
  scope: 'picked',
  movieIds: ['m1', 'm2'],
  seriesIds: ['s1'],
};

describe('startEnrichmentBody: a picked Fetch details', () => {
  it('reads a picked Fetch details with its movies and series', () => {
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
      'a picked Fetch details with no lists',
      { scope: 'picked', fields: [...ENRICH_FIELDS] },
      'A picked Fetch details names its movies and series',
    ],
    [
      'a picked Fetch details whose movies are not a list',
      { ...PICKED, movieIds: 'm1' },
      'A picked Fetch details names its movies and series',
    ],
    [
      'a picked Fetch details with an empty id',
      { ...PICKED, seriesIds: [''] },
      'A picked Fetch details names its movies and series',
    ],
    [
      'a picked Fetch details over nothing',
      { ...PICKED, movieIds: [], seriesIds: [] },
      'A picked Fetch details names a title',
    ],
    [
      'a picked Fetch details naming one movie',
      { ...PICKED, movieId: 'm1' },
      'Only a single-title Fetch details names a movie',
    ],
    [
      'a single-title Fetch details naming movies',
      { ...SINGLE, movieIds: ['m1'] },
      'Only a picked Fetch details names movies',
    ],
    [
      'a single-title Fetch details naming series',
      { ...SINGLE, seriesIds: ['s1'] },
      'Only a picked Fetch details names series',
    ],
  ])('refuses %s', (_name, body, error) => {
    expect(startEnrichmentBody(body)).toEqual({ ok: false, error });
  });
});
