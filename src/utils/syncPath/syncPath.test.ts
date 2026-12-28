import { describe, expect, it } from 'vitest';

import { parseSyncState, syncPath, syncState } from './syncPath';

const PLAIN = { fromSettings: false, review: false };

describe('syncPath', () => {
  it('names the run’s screen', () => {
    expect(syncPath()).toBe('/sync');
  });
});

describe('syncState', () => {
  it('says only what it was told', () => {
    expect(syncState({})).toEqual(PLAIN);
    expect(syncState({ fromSettings: true })).toEqual({
      fromSettings: true,
      review: false,
    });
  });
});

describe('parseSyncState', () => {
  it.each([
    PLAIN,
    { fromSettings: true, review: false },
    { fromSettings: true, review: true },
  ])('reads %o back from the state it was sent as', (opening) => {
    expect(parseSyncState(syncState(opening))).toEqual(opening);
  });

  it.each([
    ['no state', null],
    ['none given', undefined],
    ['a word', 'review'],
    ['another screen’s', { draft: { title: 'Heat' } }],
    ['values that are not true', { fromSettings: 1, review: 'true' }],
  ])('answers the plain opening for %s', (_name, state) => {
    expect(parseSyncState(state)).toEqual(PLAIN);
  });
});
