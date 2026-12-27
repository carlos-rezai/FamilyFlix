import { describe, expect, it } from 'vitest';

import * as types from '@/types';

/**
 * 94, Library sync, Phase 13 (issue #925): an import only links, so nothing
 * shared names an **Import mode**; and _Just what was added_, which only the
 * old import handed off to, is no **Enrichment scope**.
 */
describe('the shared types', () => {
  it('name no Import mode', () => {
    expect(Object.keys(types)).not.toContain('IMPORT_MODES');
  });

  it('name no scope of just what was added', () => {
    expect(types.ENRICH_SCOPES).toEqual(['missing', 'all', 'single', 'picked']);
  });
});
