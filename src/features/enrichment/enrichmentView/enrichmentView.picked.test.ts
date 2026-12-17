import { describe, expect, it } from 'vitest';

import { finishLabel, pickScopeLine, pickStartLabel } from './enrichmentView';

/**
 * 85 — Library tree, Phase 8: "Sync a Pick" (issue #801).
 *
 * The _Pick titles_ scope card's line, from the prototype's `scopeDefs`:
 * _Choose them folder by folder_ with nothing picked, else _N titles picked
 * from your Library folders_. Start's label over a Pick, its `startLabel`:
 * _Sync N titles_, in the singular for one. A picked Sync opened from Manage
 * library finishes _Back to Manage library_, as one title's does.
 */
describe('pickScopeLine — the Pick titles card’s line', () => {
  it('asks to choose them folder by folder with nothing picked', () => {
    expect(pickScopeLine(0)).toBe('Choose them folder by folder');
  });

  it('counts the titles picked from the Library folders', () => {
    expect(pickScopeLine(40)).toBe(
      '40 titles picked from your Library folders'
    );
  });

  it('says one title in the singular', () => {
    expect(pickScopeLine(1)).toBe('1 title picked from your Library folders');
  });

  it('puts in the thousands separators', () => {
    expect(pickScopeLine(1234)).toBe(
      '1,234 titles picked from your Library folders'
    );
  });
});

describe('pickStartLabel — Start over a Pick', () => {
  it('reads Sync N titles', () => {
    expect(pickStartLabel(40)).toBe('Sync 40 titles');
  });

  it('reads Sync 1 title in the singular', () => {
    expect(pickStartLabel(1)).toBe('Sync 1 title');
  });

  it('reads Sync 0 titles with nothing picked', () => {
    expect(pickStartLabel(0)).toBe('Sync 0 titles');
  });

  it('puts in the thousands separators', () => {
    expect(pickStartLabel(1234)).toBe('Sync 1,234 titles');
  });
});

describe('finishLabel — a picked Sync from Manage library', () => {
  it('reads Back to Manage library with no one title', () => {
    expect(finishLabel(null, 'manage')).toBe('Back to Manage library');
  });
});
