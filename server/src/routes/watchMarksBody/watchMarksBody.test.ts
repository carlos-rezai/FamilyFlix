// @vitest-environment node
//
// 88, Watched edit, the refactor (issue #834): the body a **Watch mark**
// posts, `{ ids, as }`. Every refusal is the one sentence; what the marks do
// is asserted through the route, in `routes.watchMarks.test.ts`.

import { describe, expect, it } from 'vitest';

import { WATCH_MARKS } from '@/types';
import { watchMarksBody } from './watchMarksBody';

const SENTENCE =
  'Body must be { ids: string[], as: watched | unwatched | reset }';

describe('watchMarksBody', () => {
  it.each(WATCH_MARKS)('reads the ids and the mark %s', (as) => {
    expect(watchMarksBody({ ids: ['e1', 'e2'], as })).toEqual({
      ok: true,
      value: { ids: ['e1', 'e2'], as },
    });
  });

  it.each([
    ['a missing body', undefined],
    ['no list', { as: 'watched' }],
    ['an empty list', { ids: [], as: 'watched' }],
    ['an id that is not a string', { ids: ['e1', 7], as: 'watched' }],
    ['no mark', { ids: ['e1'] }],
    ['an unknown mark', { ids: ['e1'], as: 'finished' }],
  ])('refuses %s in the one sentence', (_label, body) => {
    expect(watchMarksBody(body)).toEqual({ ok: false, error: SENTENCE });
  });
});
