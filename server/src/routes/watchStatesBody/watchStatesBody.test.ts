// @vitest-environment node
//
// 88, Watched edit, Phase 3 (issue #826): the body an _Undo_ posts. Each
// refused shape is asserted through the route, in `routes.watchMarks.test.ts`.

import { describe, expect, it } from 'vitest';

import { watchStatesBody } from './watchStatesBody';

const STATE = {
  id: 'e1',
  watched: false,
  resumePositionSeconds: 600,
  lastWatchedAt: '2026-06-01T00:00:00.000Z',
};

describe('watchStatesBody', () => {
  it('reads the states in order, and nothing else an entry carries', () => {
    const second = { ...STATE, id: 'e2', lastWatchedAt: null };

    expect(
      watchStatesBody({ states: [{ ...STATE, title: 'Pilot' }, second] })
    ).toEqual({ ok: true, value: [STATE, second] });
  });

  it.each([
    ['a missing body', undefined],
    ['a day with no time', { states: [{ ...STATE, lastWatchedAt: '2026' }] }],
    ['one bad entry among good', { states: [STATE, { id: 'e2' }] }],
  ])('refuses %s', (_label, body) => {
    expect(watchStatesBody(body).ok).toBe(false);
  });
});
