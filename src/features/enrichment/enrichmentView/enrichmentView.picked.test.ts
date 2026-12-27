import { describe, expect, it } from 'vitest';

import { finishLabel, pickScopeLine, pickStartLabel } from './enrichmentView';

/**
 * 85, Library tree, Phase 8 (issue #801): the _Pick titles_ scope card's line,
 * from the prototype's `scopeDefs`: _Choose them folder by folder_ with nothing
 * picked, else _N titles picked from your library_. Start's label over
 * a Pick, its `startLabel`: _Fetch details for N titles_, in the singular for
 * one. A picked Fetch details opened from Manage library finishes _Back to
 * Manage library_, as one title's does.
 */
describe('pickScopeLine — the Pick titles card’s line', () => {
  it('asks to choose them folder by folder with nothing picked', () => {
    expect(pickScopeLine(0)).toBe('Choose them folder by folder');
  });

  it('counts the titles picked from the Library folders', () => {
    expect(pickScopeLine(40)).toBe('40 titles picked from your library');
  });

  it('says one title in the singular', () => {
    expect(pickScopeLine(1)).toBe('1 title picked from your library');
  });

  it('puts in the thousands separators', () => {
    expect(pickScopeLine(1234)).toBe('1,234 titles picked from your library');
  });
});

describe('pickStartLabel — Start over a Pick', () => {
  it('reads Fetch details for N titles', () => {
    expect(pickStartLabel(40)).toBe('Fetch details for 40 titles');
  });

  it('reads Fetch details for 1 title in the singular', () => {
    expect(pickStartLabel(1)).toBe('Fetch details for 1 title');
  });

  it('reads Fetch details for 0 titles with nothing picked', () => {
    expect(pickStartLabel(0)).toBe('Fetch details for 0 titles');
  });

  it('puts in the thousands separators', () => {
    expect(pickStartLabel(1234)).toBe('Fetch details for 1,234 titles');
  });
});

describe('finishLabel — a picked Fetch details from Manage library', () => {
  it('reads Back to Manage library with no one title', () => {
    expect(finishLabel(null, 'manage')).toBe('Back to Manage library');
  });
});
