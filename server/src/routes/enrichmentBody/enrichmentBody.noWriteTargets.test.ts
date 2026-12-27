// @vitest-environment node
//
// 58, Folder layout, Phase 10 (issue #543): no Write target options.
//
// `POST /api/enrichment` takes no **Write target** options: a body without
// `writeSheet` and `writePosters` is a Fetch details, and one still sending
// them reads to the options without them.

import { describe, expect, it } from 'vitest';

import { ENRICH_FIELDS } from '@/types';
import { startEnrichmentBody } from './enrichmentBody';

const SINGLE = {
  scope: 'single',
  movieId: 'm1',
  fields: [...ENRICH_FIELDS],
} as const;

describe('startEnrichmentBody: no Write target options', () => {
  it('reads a Fetch details that names no Write targets', () => {
    expect(startEnrichmentBody(SINGLE)).toEqual({
      ok: true,
      value: { ...SINGLE },
    });
  });

  it('drops the retired switches from a body still sending them', () => {
    const body = { ...SINGLE, writeSheet: true, writePosters: false };

    expect(startEnrichmentBody(body)).toEqual({
      ok: true,
      value: { ...SINGLE },
    });
  });
});
