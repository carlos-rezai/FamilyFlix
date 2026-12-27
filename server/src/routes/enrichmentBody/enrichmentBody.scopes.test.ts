// @vitest-environment node
//
// 94, Library sync, Phase 17 (issue #929): a **Fetch details** runs on one
// title or on a **Pick**. The whole-library scopes are gone, so a request naming
// one is refused like any the server doesn't know, and no refusal calls TMDB's
// work a sync.

import { describe, expect, it } from 'vitest';

import { startEnrichmentBody } from './enrichmentBody';

const FIELDS = ['synopsis'];

describe('startEnrichmentBody: the whole-library scopes', () => {
  it.each(['missing', 'all'])('refuses %s as an unknown scope', (scope) => {
    expect(startEnrichmentBody({ scope, fields: FIELDS })).toEqual({
      ok: false,
      error: 'Unknown scope',
    });
  });
});

describe('startEnrichmentBody: what its refusals call the work', () => {
  it.each([
    ['one title named twice', { scope: 'single', movieId: 'm', seriesId: 's' }],
    ['no title', { scope: 'single' }],
    ['a movie beside a Pick', { scope: 'picked', movieId: 'm' }],
    ['a series beside a Pick', { scope: 'picked', seriesId: 's' }],
    ['no Pick', { scope: 'picked' }],
    ['an empty Pick', { scope: 'picked', movieIds: [], seriesIds: [] }],
    [
      'movies beside one title',
      { scope: 'single', movieId: 'm', movieIds: [] },
    ],
    [
      'series beside one title',
      { scope: 'single', movieId: 'm', seriesIds: [] },
    ],
  ])('never says sync: %s', (_case, body) => {
    const read = startEnrichmentBody({ ...body, fields: FIELDS });

    expect(read).toEqual({ ok: false, error: expect.any(String) });
    expect(read).not.toEqual({
      ok: false,
      error: expect.stringMatching(/sync/i),
    });
  });
});
